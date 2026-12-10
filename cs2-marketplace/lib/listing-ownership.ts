/** How long a saved inventory snapshot can prove ownership without calling Steam. */
export const LISTING_OWNERSHIP_WINDOW_MS = 10 * 60_000

export type ListingOwnershipSnapshot = {
  fetchedAt: number
  assetIds: readonly string[]
  /**
   * False when the saved snapshot has no item certificate. That snapshot is
   * stale for inspect data, so the freshness window must not skip a live fetch.
   * Omit it when the caller is only checking ownership.
   */
  inspectReady?: boolean
}

export type ListingOwnershipDecision =
  | { action: "allow"; source: "snapshot" | "listing" }
  | { action: "deny" }
  | { action: "fetch" }

/**
 * A fresh snapshot is the proof. A fresh snapshot that lacks the asset is a
 * denial. Re-publishing uses a stored listing, or an older snapshot that still
 * contains the asset, and does not call Steam. Anything else needs a fetch.
 */
export function decideListingOwnership(input: {
  now: number
  assetId: string
  snapshot: ListingOwnershipSnapshot | null
  storedAssetIds: readonly string[]
  windowMs?: number
}): ListingOwnershipDecision {
  const windowMs = input.windowMs ?? LISTING_OWNERSHIP_WINDOW_MS
  const snapshot = input.snapshot
  const age = snapshot == null ? Number.POSITIVE_INFINITY : input.now - snapshot.fetchedAt
  const withinWindow = snapshot != null && age >= 0 && age <= windowMs
  if (snapshot?.inspectReady === false) {
    if (withinWindow && !snapshot.assetIds.includes(input.assetId)) return { action: "deny" }
    return { action: "fetch" }
  }
  const fresh = withinWindow
  if (fresh && snapshot) {
    return snapshot.assetIds.includes(input.assetId)
      ? { action: "allow", source: "snapshot" }
      : { action: "deny" }
  }
  if (input.storedAssetIds.includes(input.assetId)) {
    return { action: "allow", source: "listing" }
  }
  if (snapshot?.assetIds.includes(input.assetId)) {
    return { action: "allow", source: "snapshot" }
  }
  return { action: "fetch" }
}

export type ListingOwnershipResult =
  | { ok: true; source: "snapshot" | "listing" | "steam" }
  | { ok: false; error: "not_found" | "private" | "steam_unavailable" | "steam_429"; retryAfterSeconds?: number }

function retryAfterSeconds(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("retryAfterSeconds" in error)) return undefined
  const value = Number((error as { retryAfterSeconds?: number }).retryAfterSeconds)
  return Number.isFinite(value) && value > 0 ? Math.ceil(value) : undefined
}

/**
 * Resolve ownership. `fetchOwnedIds` runs only when the snapshot and the
 * seller's stored listings cannot answer.
 */
export async function resolveListingOwnership(
  input: {
    now: number
    assetId: string
    snapshot: ListingOwnershipSnapshot | null
    storedAssetIds: readonly string[]
    windowMs?: number
  },
  fetchOwnedIds: () => Promise<Set<string>>,
): Promise<ListingOwnershipResult> {
  const decision = decideListingOwnership(input)
  if (decision.action === "allow") return { ok: true, source: decision.source }
  if (decision.action === "deny") return { ok: false, error: "not_found" }

  try {
    const ids = await fetchOwnedIds()
    if (ids.has(input.assetId)) return { ok: true, source: "steam" }
    return { ok: false, error: "not_found" }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message === "private") return { ok: false, error: "private" }
    if (message === "steam_429") {
      return { ok: false, error: "steam_429", retryAfterSeconds: retryAfterSeconds(error) ?? 60 }
    }
    return { ok: false, error: "steam_unavailable" }
  }
}
