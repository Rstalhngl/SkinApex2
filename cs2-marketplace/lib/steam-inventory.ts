import { fetchSteamInventoryPage } from "@/lib/steam-community-inventory"

const CACHE_MS = 120_000

interface SteamAsset {
  assetid: string
  classid: string
  instanceid: string
}

type AssetCacheEntry = { ids: Set<string>; at: number }
const assetCache = new Map<string, AssetCacheEntry>()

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

  const page1 = await fetchSteamInventoryPage<SteamAsset, unknown>(steamId)
  let assets = [...page1.assets]

  if (page1.more && page1.lastAssetId) {
    const page2 = await fetchSteamInventoryPage<SteamAsset, unknown>(steamId, page1.lastAssetId)
    assets = [...assets, ...page2.assets]
    if (page2.more && page2.lastAssetId) {
      const page3 = await fetchSteamInventoryPage<SteamAsset, unknown>(steamId, page2.lastAssetId)
      assets = [...assets, ...page3.assets]
    }
  }

  const ids = new Set(assets.map((a) => a.assetid))
  assetCache.set(steamId, { ids, at: Date.now() })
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