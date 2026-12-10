import { roundMoney } from "@/lib/money"

/**
 * Same one-hour window the price display uses for Frankfurter.
 * A quote older than this is not used to credit a deposit.
 */
export const FX_MAX_AGE_MS = 60 * 60 * 1000

/** Display-only stand-in. Deposit credits never use this. */
export const DISPLAY_FALLBACK_TRY_PER_USD = 45.96

const FRANKFURTER_URL = "https://api.frankfurter.dev/v1/latest?from=TRY"
const FAILURE_BACKOFF_MS = 30_000

export type LiveFx = {
  /** Frankfurter USD per 1 TRY. This is the rate `tryFromUsd` divides by. */
  usdPerTry: number
  /** TRY per 1 USD, the rate shown as "today's rate". */
  tryPerUsd: number
  rates: Record<string, number>
  quotedAt: number
}

let cached: LiveFx | null = null
let failedAt = 0
let testOverride: LiveFx | null | undefined

/** TRY amount for a USD figure, rounded to kuruş the same way listing prices are. */
export function walletTryFromUsd(usd: number, usdPerTry: number): number | null {
  if (!Number.isFinite(usd) || usd <= 0) return null
  if (!Number.isFinite(usdPerTry) || usdPerTry <= 0) return null
  const amount = roundMoney(usd / usdPerTry)
  if (!Number.isFinite(amount) || amount <= 0) return null
  return amount
}

export function setLiveFxForTests(rate: { tryPerUsd: number; quotedAt?: number } | null): void {
  if (process.env.NODE_ENV === "production") throw new Error("fx test hook is not available in production")
  if (rate == null) {
    testOverride = null
    return
  }
  if (!Number.isFinite(rate.tryPerUsd) || rate.tryPerUsd <= 0) {
    testOverride = null
    return
  }
  testOverride = {
    tryPerUsd: rate.tryPerUsd,
    usdPerTry: 1 / rate.tryPerUsd,
    rates: { TRY: 1, USD: 1 / rate.tryPerUsd },
    quotedAt: rate.quotedAt ?? Date.now(),
  }
}

export function clearLiveFxForTests(): void {
  if (process.env.NODE_ENV === "production") return
  testOverride = undefined
}

function fresh(quote: LiveFx, now = Date.now()): boolean {
  return quote.tryPerUsd > 0 && quote.usdPerTry > 0 && now - quote.quotedAt < FX_MAX_AGE_MS
}

/** Live Frankfurter quote. Null when the rate is missing or older than FX_MAX_AGE_MS. */
export async function getLiveFx(): Promise<LiveFx | null> {
  if (testOverride !== undefined) {
    if (testOverride == null) return null
    return fresh(testOverride) ? testOverride : null
  }
  const now = Date.now()
  if (cached && fresh(cached, now)) return cached
  if (failedAt && now - failedAt < FAILURE_BACKOFF_MS) return null
  try {
    const res = await fetch(FRANKFURTER_URL, { cache: "no-store" })
    if (!res.ok) {
      failedAt = now
      return null
    }
    const data = await res.json() as { rates?: Record<string, number> }
    const usdPerTry = Number(data?.rates?.USD)
    if (!Number.isFinite(usdPerTry) || usdPerTry <= 0) {
      failedAt = now
      return null
    }
    cached = {
      usdPerTry,
      tryPerUsd: 1 / usdPerTry,
      rates: { TRY: 1, ...(data.rates ?? {}) },
      quotedAt: now,
    }
    failedAt = 0
    return cached
  } catch {
    failedAt = now
    return null
  }
}

export async function quoteTryForUsd(usd: number): Promise<{ tryAmount: number; tryPerUsd: number; quotedAt: number } | null> {
  const fx = await getLiveFx()
  if (!fx) return null
  const tryAmount = walletTryFromUsd(usd, fx.usdPerTry)
  if (tryAmount == null) return null
  return { tryAmount, tryPerUsd: fx.tryPerUsd, quotedAt: fx.quotedAt }
}
