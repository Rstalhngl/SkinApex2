/** A Steam inventory action, as returned on a description. */
export type SteamInspectAction = {
  name?: string
  link?: string
}

/** One row from Steam's asset_properties list. Property 6 is the item certificate. */
export type InspectAssetProperty = {
  propertyid: number
  int_value?: string
  float_value?: string
  string_value?: string
}

type InspectDescription = {
  classid?: string
  instanceid?: string
  actions?: SteamInspectAction[] | null
  market_actions?: SteamInspectAction[] | null
}

const PREVIEW = "csgo_econ_action_preview"
/** A Steam template token. `%20` is a space and is left alone. */
const PLACEHOLDER = /%(?:25)?[a-z_][a-z0-9_]*(?::[a-z0-9_]+)?%(?:25)?/i
const PROPID = /%(?:25)?propid:(\d+)%(?:25)?/gi

function isPreviewScheme(value: string): boolean {
  return value.startsWith("steam://rungame/730/") || value.startsWith("steam://run/730/")
}

/**
 * A stored inspect link is usable when it is Steam's preview action and no
 * template token is left. Current inventories use steam://run/730//; older
 * ones use steam://rungame/730/.
 */
export function isInspectLink(value: string | undefined | null): value is string {
  if (!value) return false
  const link = value.trim()
  if (!isPreviewScheme(link) || !link.includes(PREVIEW)) return false
  return !PLACEHOLDER.test(link)
}

function propertyToken(properties: InspectAssetProperty[] | undefined, id: string): string | undefined {
  const propertyId = Number(id)
  const prop = properties?.find((item) => item.propertyid === propertyId)
  const value = prop?.string_value ?? prop?.int_value ?? prop?.float_value
  return value != null && value !== "" ? String(value) : undefined
}

/**
 * Fill a Steam "Inspect in Game" template. Owner, asset, and %propid:N% are
 * replaced only with values from the same inventory response. A link that
 * still contains a placeholder (for example %listingid% or an unknown
 * property) is dropped. Nothing is synthesized when Steam did not send the action.
 */
export function resolveInspectLink(
  description: Pick<InspectDescription, "actions" | "market_actions"> | null | undefined,
  ownerSteamId: string,
  assetId: string,
  properties?: InspectAssetProperty[],
): string | undefined {
  if (!description || !ownerSteamId || !assetId) return undefined
  const candidates = [...(description.actions ?? []), ...(description.market_actions ?? [])]
  for (const action of candidates) {
    const raw = action?.link?.trim()
    if (!raw || !isPreviewScheme(raw) || !raw.includes(PREVIEW)) continue
    if (action.name && !/inspect/i.test(action.name)) continue
    const filled = raw
      .replaceAll("%owner_steamid%", ownerSteamId)
      .replaceAll("%assetid%", assetId)
      .replaceAll("%25owner_steamid%25", ownerSteamId)
      .replaceAll("%25assetid%25", assetId)
      .replace(PROPID, (token, id: string) => propertyToken(properties, id) ?? token)
    if (!isInspectLink(filled)) continue
    return filled
  }
  return undefined
}

export function inspectLinksFromInventory(
  assets: {
    assetid?: string
    classid?: string
    instanceid?: string
    asset_properties?: InspectAssetProperty[]
  }[],
  descriptions: InspectDescription[],
  ownerSteamId: string,
): Map<string, string> {
  const byClass = new Map<string, InspectDescription>()
  for (const description of descriptions) {
    if (!description.classid) continue
    byClass.set(`${description.classid}_${description.instanceid ?? "0"}`, description)
  }
  const links = new Map<string, string>()
  for (const asset of assets) {
    if (!asset.assetid || !asset.classid) continue
    const description = byClass.get(`${asset.classid}_${asset.instanceid ?? "0"}`)
    const link = resolveInspectLink(description, ownerSteamId, asset.assetid, asset.asset_properties)
    if (link) links.set(asset.assetid, link)
  }
  return links
}
