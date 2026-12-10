/**
 * One door for Steam inventory HTTP. Callers share a concurrency limit,
 * a per-seller gap, a short success cache, and backoff on 429 and 5xx.
 */

export const STEAM_INVENTORY_CONCURRENCY = 1
export const STEAM_INVENTORY_CACHE_MS = 60_000
export const STEAM_SELLER_INTERVAL_MS = 15_000
export const STEAM_PAGE_INTERVAL_MS = 1_000
export const STEAM_MAX_ATTEMPTS = 3
export const STEAM_MAX_INLINE_WAIT_MS = 2_000
export const STEAM_MIN_BACKOFF_MS = 750

export class SteamRetryableError extends Error {
  readonly status: number
  readonly retryAfterMs?: number

  constructor(status: number, retryAfterMs?: number) {
    super(status === 429 ? "steam_429" : `steam_${status}`)
    this.name = "SteamRetryableError"
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

export class SteamInventoryRateLimitError extends Error {
  readonly retryAfterSeconds: number

  constructor(retryAfterSeconds: number) {
    super("steam_429")
    this.name = "SteamInventoryRateLimitError"
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds))
  }
}

export function isRetryableSteamStatus(status: number): boolean {
  return status === 429 || status >= 500
}

/** Steam sends delta-seconds or an HTTP date. */
export function parseRetryAfterMs(header: string | null | undefined, now = Date.now()): number | undefined {
  if (!header) return undefined
  const trimmed = header.trim()
  if (!trimmed) return undefined
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000
  const date = Date.parse(trimmed)
  if (Number.isNaN(date)) return undefined
  return Math.max(0, date - now)
}

/**
 * Delay before another attempt. Retry-After wins. Otherwise the wait doubles
 * per attempt. Jitter spreads retries. The result is never a tight loop.
 */
export function backoffDelayMs(
  attempt: number,
  retryAfterMs: number | undefined,
  random: () => number = Math.random,
): number {
  const base = retryAfterMs != null && retryAfterMs > 0
    ? retryAfterMs
    : 1_000 * 2 ** Math.max(0, attempt)
  const roll = Math.min(1, Math.max(0, random()))
  const jitter = Math.floor(base * 0.25 * roll)
  return Math.max(STEAM_MIN_BACKOFF_MS, base + jitter)
}

type CacheEntry<T> = { value: T; at: number }

export type SteamInventoryLimiter = {
  remainingMs: (now?: number) => number
  run: <T>(request: SteamInventoryRun<T>) => Promise<T>
  reset: () => void
}

export type SteamInventoryRun<T> = {
  steamId: string
  cacheKey: string
  bypassCache?: boolean
  continuation?: boolean
  perform: () => Promise<T>
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  random?: () => number
}

type LimiterOptions = {
  concurrency?: number
  cacheMs?: number
  sellerIntervalMs?: number
  pageIntervalMs?: number
  maxAttempts?: number
  maxInlineWaitMs?: number
  random?: () => number
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

export function createSteamInventoryLimiter(options: LimiterOptions = {}): SteamInventoryLimiter {
  const concurrency = options.concurrency ?? STEAM_INVENTORY_CONCURRENCY
  const cacheMs = options.cacheMs ?? STEAM_INVENTORY_CACHE_MS
  const sellerIntervalMs = options.sellerIntervalMs ?? STEAM_SELLER_INTERVAL_MS
  const pageIntervalMs = options.pageIntervalMs ?? STEAM_PAGE_INTERVAL_MS
  const maxAttempts = options.maxAttempts ?? STEAM_MAX_ATTEMPTS
  const maxInlineWaitMs = options.maxInlineWaitMs ?? STEAM_MAX_INLINE_WAIT_MS
  const defaultSleep = options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)))
  const defaultNow = options.now ?? Date.now
  const defaultRandom = options.random ?? Math.random

  const cache = new Map<string, CacheEntry<unknown>>()
  const lastRequestAt = new Map<string, number>()
  let globalLimitedUntil = 0
  let active = 0
  const waiters: Array<() => void> = []

  function readCache<T>(key: string, now: number): T | undefined {
    const hit = cache.get(key)
    if (!hit || now - hit.at > cacheMs) return undefined
    return hit.value as T
  }

  async function acquire(): Promise<void> {
    if (active < concurrency) {
      active += 1
      return
    }
    await new Promise<void>((resolve) => {
      waiters.push(resolve)
    })
    active += 1
  }

  function release(): void {
    active -= 1
    const next = waiters.shift()
    if (next) next()
  }

  async function pause(ms: number, sleep: (ms: number) => Promise<void>): Promise<void> {
    if (ms <= 0) return
    await sleep(ms)
  }

  return {
    remainingMs(now = defaultNow()) {
      return Math.max(0, globalLimitedUntil - now)
    },
    async run<T>(request: SteamInventoryRun<T>): Promise<T> {
      const nowFn = request.now ?? defaultNow
      const sleep = request.sleep ?? defaultSleep
      const random = request.random ?? defaultRandom
      const started = nowFn()
      if (!request.bypassCache) {
        const cached = readCache<T>(request.cacheKey, started)
        if (cached !== undefined) return cached
      }

      await acquire()
      try {
        const entered = nowFn()
        if (!request.bypassCache) {
          const cached = readCache<T>(request.cacheKey, entered)
          if (cached !== undefined) return cached
        }

        const globalWait = Math.max(0, globalLimitedUntil - entered)
        if (globalWait > maxInlineWaitMs) {
          throw new SteamInventoryRateLimitError(globalWait / 1000)
        }
        await pause(globalWait, sleep)

        const interval = request.continuation ? pageIntervalMs : sellerIntervalMs
        const previous = lastRequestAt.get(request.steamId) ?? 0
        const sellerWait = Math.max(0, previous + interval - nowFn())
        if (sellerWait > maxInlineWaitMs) {
          throw new SteamInventoryRateLimitError(sellerWait / 1000)
        }
        await pause(sellerWait, sleep)

        let attempt = 0
        while (attempt < maxAttempts) {
          lastRequestAt.set(request.steamId, nowFn())
          try {
            const value = await request.perform()
            cache.set(request.cacheKey, { value, at: nowFn() })
            return value
          } catch (error) {
            if (!(error instanceof SteamRetryableError) || !isRetryableSteamStatus(error.status)) throw error
            const delay = backoffDelayMs(attempt, error.retryAfterMs, random)
            const lastAttempt = attempt >= maxAttempts - 1
            if (lastAttempt || delay > maxInlineWaitMs) {
              globalLimitedUntil = Math.max(globalLimitedUntil, nowFn() + delay)
              throw new SteamInventoryRateLimitError(delay / 1000)
            }
            await pause(delay, sleep)
            attempt += 1
          }
        }
        throw new SteamInventoryRateLimitError(1)
      } finally {
        release()
      }
    },
    reset() {
      cache.clear()
      lastRequestAt.clear()
      globalLimitedUntil = 0
      active = 0
      waiters.splice(0, waiters.length)
    },
  }
}

export const steamInventoryLimiter = createSteamInventoryLimiter()
