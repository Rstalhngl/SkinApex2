import type { InventoryItem } from "@/lib/inventory-types"

export type InventoryClientError =
  | "private"
  | "timeout"
  | "steam_busy"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "error"

export interface InventoryClientResult {
  items: InventoryItem[]
  total: number
  error: InventoryClientError | null
  stale: boolean
  listingsClosed: number
}

const MEMORY_MS = 5 * 60_000
const memory = new Map<string, { at: number; items: InventoryItem[]; total: number }>()
const inflight = new Map<string, Promise<InventoryClientResult>>()

function asItems(raw: unknown): InventoryItem[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is InventoryItem =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as InventoryItem).assetId === "string",
  )
}

function result(
  error: InventoryClientError | null,
  items: InventoryItem[] = [],
  total = items.length,
  stale = false,
  listingsClosed = 0,
): InventoryClientResult {
  return { items, total, error, stale, listingsClosed }
}

async function requestInventory(steamId: string, refresh: boolean): Promise<InventoryClientResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 16_000)
  try {
    const qs = new URLSearchParams({ steamId })
    if (refresh) qs.set("refresh", "1")
    const res = await fetch(`/api/inventory?${qs}`, {
      signal: controller.signal,
      credentials: "same-origin",
    })
    const remembered = () => {
      const hit = memory.get(steamId)
      return hit && hit.items.length > 0 ? result(null, hit.items, hit.total, true) : null
    }
    if (res.status === 401) return result("unauthorized")
    if (res.status === 403) return result("forbidden")
    if (res.status === 429) return remembered() ?? result("rate_limited")
    if (!res.ok) return remembered() ?? result("error")

    const data = await res.json() as {
      items?: unknown
      total?: number
      error?: string
      stale?: boolean
      listingsClosed?: number
    }
    const items = asItems(data.items)
    const total = typeof data.total === "number" ? data.total : items.length
    const listingsClosed = typeof data.listingsClosed === "number" ? data.listingsClosed : 0
    if (data.error === "private") return result("private", [], 0, false, listingsClosed)
    if (items.length > 0 || !data.error) {
      memory.set(steamId, { at: Date.now(), items, total })
      return result(null, items, total, Boolean(data.stale))
    }
    const cached = remembered()
    if (cached) return cached
    if (data.error === "timeout") return result("timeout")
    if (
      data.error === "steam_429" ||
      data.error === "steam_503" ||
      data.error === "steam_unavailable"
    ) {
      return result("steam_busy")
    }
    if (data.error === "rate_limited") return result("rate_limited")
    return result("error")
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError"
    const hit = memory.get(steamId)
    if (hit && hit.items.length > 0) return result(null, hit.items, hit.total, true)
    return result(aborted ? "timeout" : "error")
  } finally {
    clearTimeout(timer)
  }
}

/** One in-flight load per player so the profile tab and inventory sheet share it. */
export function fetchOwnInventory(steamId: string, refresh = false): Promise<InventoryClientResult> {
  if (!refresh) {
    const hit = memory.get(steamId)
    if (hit && Date.now() - hit.at < MEMORY_MS) {
      return Promise.resolve(result(null, hit.items, hit.total))
    }
  }
  const pending = inflight.get(steamId)
  if (pending) return pending
  const promise = requestInventory(steamId, refresh).finally(() => {
    if (inflight.get(steamId) === promise) inflight.delete(steamId)
  })
  inflight.set(steamId, promise)
  return promise
}
