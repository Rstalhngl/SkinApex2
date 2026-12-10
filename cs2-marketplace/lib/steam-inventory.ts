import { fetchSteamInventoryPage } from "@/lib/steam-community-inventory"
import { inspectLinksFromInventory } from "@/lib/inspect-link"
import { backfillListingInspectLinks } from "@/lib/listings-store"

const CACHE_MS = 120_000

interface SteamAsset {
  assetid: string
  classid: string
  instanceid: string
  asset_properties?: { propertyid: number; int_value?: string; float_value?: string; string_value?: string }[]
}

type SteamInspectDescription = {
  classid?: string
  instanceid?: string
  actions?: { name?: string; link?: string }[] | null
  market_actions?: { name?: string; link?: string }[] | null
}

type AssetCacheEntry = { ids: Set<string>; at: number }
const assetCache = new Map<string, AssetCacheEntry>()
const inspectCache = new Map<string, { links: Map<string, string>; at: number }>()

export function getCachedInspectLink(steamId: string, assetId: string): string | undefined {
  const hit = inspectCache.get(steamId)
  if (!hit || Date.now() - hit.at > CACHE_MS) return undefined
  return hit.links.get(assetId)
}

export function rememberInspectLinks(steamId: string, links: Map<string, string>): void {
  inspectCache.set(steamId, { links, at: Date.now() })
  if (links.size === 0) return
  void backfillListingInspectLinks(steamId, links).catch((err) => {
    console.error("Inspect link backfill failed:", err)
  })
}

export type AssetOwnershipResult =
  | { ok: true }
  | { ok: false; error: "private" | "not_found" | "steam_unavailable" }

/** Cache asset IDs after a successful inventory fetch (e.g. from /api/inventory). */
export function cacheUserAssetIds(steamId: string, assetIds: Iterable<string>): void {
  assetCache.set(steamId, { ids: new Set(assetIds), at: Date.now() })
}

function getCachedAssetIds(steamId: string): Set<string> | null {
  const hit = assetCache.get(steamId)
  if (!hit || Date.now() - hit.at > CACHE_MS) return null
  return hit.ids
}

/** Returns all asset IDs in a user's CS2 inventory (up to 6000 items). */
export async function fetchUserAssetIds(steamId: string): Promise<Set<string>> {
  const cached = getCachedAssetIds(steamId)
  if (cached) return cached

  const page1 = await fetchSteamInventoryPage<SteamAsset, SteamInspectDescription>(steamId)
  let assets = [...page1.assets]
  let descriptions = [...page1.descriptions]

  if (page1.more && page1.lastAssetId) {
    const page2 = await fetchSteamInventoryPage<SteamAsset, SteamInspectDescription>(steamId, page1.lastAssetId)
    assets = [...assets, ...page2.assets]
    descriptions = [...descriptions, ...page2.descriptions]
    if (page2.more && page2.lastAssetId) {
      const page3 = await fetchSteamInventoryPage<SteamAsset, SteamInspectDescription>(steamId, page2.lastAssetId)
      assets = [...assets, ...page3.assets]
      descriptions = [...descriptions, ...page3.descriptions]
    }
  }

  const ids = new Set(assets.map((a) => a.assetid))
  assetCache.set(steamId, { ids, at: Date.now() })
  rememberInspectLinks(steamId, inspectLinksFromInventory(assets, descriptions, steamId))
  return ids
}

export async function verifyAssetOwnership(
  steamId: string,
  assetId: string,
  opts?: { skipCache?: boolean },
): Promise<AssetOwnershipResult> {
  try {
    let ids: Set<string>
    if (opts?.skipCache) {
      assetCache.delete(steamId)
      inspectCache.delete(steamId)
      ids = await fetchUserAssetIds(steamId)
    } else {
      ids = await fetchUserAssetIds(steamId)
    }
    if (ids.has(assetId)) return { ok: true }
    return { ok: false, error: "not_found" }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private") return { ok: false, error: "private" }
    return { ok: false, error: "steam_unavailable" }
  }
}

/** @deprecated Use verifyAssetOwnership for structured errors. */
export async function userOwnsAsset(steamId: string, assetId: string): Promise<boolean> {
  const result = await verifyAssetOwnership(steamId, assetId)
  return result.ok
}