import { isInspectLink, resolveInspectLink } from "./inspect-link"

/** The Inspect template current Steam inventories send. %propid:6% is the item certificate. */
export const STEAM_INSPECT_TEMPLATE = "steam://run/730//+csgo_econ_action_preview%20%propid:6%"

export type StoredAssetProperty = {
  propertyid: number
  int_value?: string
  float_value?: string
  string_value?: string
}

export type StoredInspectAction = { name?: string; link?: string }

/** Fields a saved inventory snapshot may carry for one asset. */
export type SnapshotInspectItem = {
  assetId: string
  inspectLink?: string
  float?: number
  patternSeed?: number
  assetProperties?: StoredAssetProperty[]
  inspectActions?: StoredInspectAction[]
  marketActions?: StoredInspectAction[]
}

export type BackfillListing = {
  id: string
  sellerId: string
  assetId: string
  name?: string
  marketHashName?: string
  inspectLink?: string
  float?: number
  patternSeed?: number
  status?: string
}

export type BackfillChange = {
  listingId: string
  sellerId: string
  assetId: string
  name?: string
  inspectLink?: string
  float?: number
  patternSeed?: number
}

export type BackfillSkip = {
  listingId: string
  sellerId: string
  assetId: string
  name?: string
  reason: string
}

export type BackfillPlan = {
  updates: BackfillChange[]
  skipped: BackfillSkip[]
  /** Sellers whose snapshot has no property-6 certificate at all. */
  sellersMissingCertificate: string[]
}

export function itemCertificate(item: SnapshotInspectItem | undefined): string | undefined {
  const value = item?.assetProperties?.find((row) => row.propertyid === 6)?.string_value
  return value ? String(value) : undefined
}

function definedFields<T extends Record<string, unknown>>(row: T): Partial<T> {
  const next: Partial<T> = {}
  for (const key of Object.keys(row) as (keyof T)[]) {
    if (row[key] !== undefined) next[key] = row[key]
  }
  return next
}

/** Overlay a live Steam payload onto items already stored. Does not call Steam. */
export function applySteamInspectToSnapshotItems<T extends SnapshotInspectItem>(
  ownerSteamId: string,
  existing: readonly T[],
  assets: readonly { assetid?: string; classid?: string; instanceid?: string; asset_properties?: StoredAssetProperty[] }[],
  descriptions: readonly { classid?: string; instanceid?: string; actions?: StoredInspectAction[] | null; market_actions?: StoredInspectAction[] | null }[],
): T[] {
  const descriptionsByKey = new Map(descriptions.map((row) => [`${row.classid}_${row.instanceid}`, row]))
  const fieldsByAsset = new Map<string, ReturnType<typeof inspectFieldsFromSteamAsset>>()
  for (const asset of assets) {
    if (!asset.assetid) continue
    fieldsByAsset.set(
      String(asset.assetid),
      inspectFieldsFromSteamAsset(ownerSteamId, asset, descriptionsByKey.get(`${asset.classid}_${asset.instanceid}`)),
    )
  }
  return existing.map((item) => {
    const fields = fieldsByAsset.get(item.assetId)
    if (!fields) return item
    return { ...item, ...definedFields(fields) }
  })
}

export function snapshotHasInspectPayload(items: readonly SnapshotInspectItem[]): boolean {
  return items.some((item) => Boolean(itemCertificate(item)) || isInspectLink(item.inspectLink))
}

function wearFromProperties(properties: StoredAssetProperty[] | undefined): { float?: number; patternSeed?: number } {
  const result: { float?: number; patternSeed?: number } = {}
  for (const prop of properties ?? []) {
    if (prop.propertyid === 2 && prop.float_value != null) {
      const value = Number.parseFloat(prop.float_value)
      if (Number.isFinite(value)) result.float = value
    }
    if (prop.propertyid === 1 && prop.int_value != null) {
      const value = Number.parseInt(prop.int_value, 10)
      if (Number.isFinite(value)) result.patternSeed = value
    }
  }
  return result
}

export function inspectFieldsFromSteamAsset(
  ownerSteamId: string,
  asset: { assetid?: string; asset_properties?: StoredAssetProperty[] },
  description: { actions?: StoredInspectAction[] | null; market_actions?: StoredInspectAction[] | null } | undefined,
): Pick<SnapshotInspectItem, "inspectLink" | "float" | "patternSeed" | "assetProperties" | "inspectActions" | "marketActions"> {
  const properties = asset.asset_properties?.length ? asset.asset_properties : undefined
  const actions = description?.actions?.length ? description.actions : undefined
  const marketActions = description?.market_actions?.length ? description.market_actions : undefined
  const wear = wearFromProperties(properties)
  const link = description
    ? resolveInspectLink(description, ownerSteamId, asset.assetid ?? "", properties)
    : itemCertificate({ assetId: asset.assetid ?? "", assetProperties: properties })
      ? resolveInspectLink(
          { actions: [{ name: "Inspect in Game...", link: STEAM_INSPECT_TEMPLATE }] },
          ownerSteamId,
          asset.assetid ?? "",
          properties,
        )
      : undefined
  return {
    inspectLink: link,
    float: wear.float,
    patternSeed: wear.patternSeed,
    assetProperties: properties,
    inspectActions: actions,
    marketActions,
  }
}

const MISSING_CERTIFICATE =
  "snapshot has no asset properties (property 6 item certificate) and no stored inspect actions. A successful live Steam fetch is required before an inspect link can be rebuilt."

/** Rebuild the inspect link from data already stored on the snapshot. Never calls Steam. */
export function rebuildInspectLink(
  ownerSteamId: string,
  assetId: string,
  item: SnapshotInspectItem,
): { link?: string; reason?: string } {
  const properties = item.assetProperties
  const actions = item.inspectActions
  const marketActions = item.marketActions
  if ((actions?.length || marketActions?.length) && (properties?.length || isInspectLink(item.inspectLink))) {
    const link = resolveInspectLink(
      { actions, market_actions: marketActions },
      ownerSteamId,
      assetId,
      properties,
    )
    if (link) return { link }
  }
  if (itemCertificate(item)) {
    const link = resolveInspectLink(
      { actions: [{ name: "Inspect in Game...", link: STEAM_INSPECT_TEMPLATE }] },
      ownerSteamId,
      assetId,
      properties,
    )
    if (link) return { link }
    return { reason: "item certificate was stored but the inspect resolver rejected it" }
  }
  if (isInspectLink(item.inspectLink)) return { link: item.inspectLink }
  if (!properties?.length && !actions?.length && !marketActions?.length) {
    return { reason: MISSING_CERTIFICATE }
  }
  return { reason: "snapshot item has no usable item certificate" }
}

function sameNumber(left: number | undefined, right: number | undefined): boolean {
  if (left == null && right == null) return true
  if (left == null || right == null) return false
  return Math.abs(left - right) < 1e-8
}

/**
 * Plan listing updates from snapshots already on disk. Listings whose seller
 * snapshot lacks a certificate are skipped with that reason.
 */
export function planInspectBackfill(
  listings: readonly BackfillListing[],
  snapshots: ReadonlyMap<string, { items: readonly SnapshotInspectItem[] }>,
): BackfillPlan {
  const updates: BackfillChange[] = []
  const skipped: BackfillSkip[] = []
  const sellersMissingCertificate: string[] = []
  const seenSellers = new Set<string>()

  for (const listing of listings) {
    if (listing.status === "sold") {
      skipped.push({
        listingId: listing.id,
        sellerId: listing.sellerId,
        assetId: listing.assetId,
        name: listing.marketHashName || listing.name,
        reason: `status is ${listing.status}`,
      })
      continue
    }
    const snapshot = snapshots.get(listing.sellerId)
    if (!snapshot) {
      skipped.push({
        listingId: listing.id,
        sellerId: listing.sellerId,
        assetId: listing.assetId,
        name: listing.marketHashName || listing.name,
        reason: "no inventory snapshot stored for this seller",
      })
      continue
    }
    if (!seenSellers.has(listing.sellerId)) {
      seenSellers.add(listing.sellerId)
      if (!snapshotHasInspectPayload(snapshot.items)) sellersMissingCertificate.push(listing.sellerId)
    }
    const item = snapshot.items.find((row) => row.assetId === listing.assetId)
    if (!item) {
      skipped.push({
        listingId: listing.id,
        sellerId: listing.sellerId,
        assetId: listing.assetId,
        name: listing.marketHashName || listing.name,
        reason: "asset id is not in the stored snapshot",
      })
      continue
    }
    const rebuilt = rebuildInspectLink(listing.sellerId, listing.assetId, item)
    const wear = wearFromProperties(item.assetProperties)
    const float = item.float ?? wear.float
    const patternSeed = item.patternSeed ?? wear.patternSeed
    if (!rebuilt.link && float == null && patternSeed == null) {
      skipped.push({
        listingId: listing.id,
        sellerId: listing.sellerId,
        assetId: listing.assetId,
        name: listing.marketHashName || listing.name,
        reason: rebuilt.reason ?? MISSING_CERTIFICATE,
      })
      continue
    }
    const nextLink = rebuilt.link
    const nextFloat = float
    const nextSeed = patternSeed
    const linkSame = !nextLink || nextLink === listing.inspectLink
    const floatSame = nextFloat == null || sameNumber(nextFloat, listing.float)
    const seedSame = nextSeed == null || nextSeed === listing.patternSeed
    if (linkSame && floatSame && seedSame) {
      skipped.push({
        listingId: listing.id,
        sellerId: listing.sellerId,
        assetId: listing.assetId,
        name: listing.marketHashName || listing.name,
        reason: nextLink ? "inspect link, float, and pattern already match the snapshot" : "nothing new to write",
      })
      continue
    }
    updates.push({
      listingId: listing.id,
      sellerId: listing.sellerId,
      assetId: listing.assetId,
      name: listing.marketHashName || listing.name,
      inspectLink: !linkSame ? nextLink : undefined,
      float: !floatSame ? nextFloat : undefined,
      patternSeed: !seedSame ? nextSeed : undefined,
    })
  }

  return { updates, skipped, sellersMissingCertificate }
}
