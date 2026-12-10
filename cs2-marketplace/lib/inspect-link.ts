/** A Steam inventory action, as returned on a description. */
export type SteamInspectAction = {
  name?: string
  link?: string
}

type InspectDescription = {
  classid?: string
  instanceid?: string
  actions?: SteamInspectAction[] | null
  market_actions?: SteamInspectAction[] | null
}

const PREVIEW = "csgo_econ_action_preview"
const PLACEHOLDER = /%[a-z0-9_]+%/i

/**
 * Fill a Steam "Inspect in Game" template with the owner and asset we already
 * have. Links that still contain a placeholder (for example a market listing
 * id) are dropped. Nothing is synthesized when Steam did not send the action.
 */
export function resolveInspectLink(
  description: Pick<InspectDescription, "actions" | "market_actions"> | null | undefined,
  ownerSteamId: string,
  assetId: string,
): string | undefined {
  if (!description || !ownerSteamId || !assetId) return undefined
  const candidates = [...(description.actions ?? []), ...(description.market_actions ?? [])]
  for (const action of candidates) {
    const raw = action?.link?.trim()
    if (!raw || !raw.startsWith("steam://rungame/730/") || !raw.includes(PREVIEW)) continue
    if (action.name && !/inspect/i.test(action.name)) continue
    const filled = raw
      .replaceAll("%owner_steamid%", ownerSteamId)
      .replaceAll("%assetid%", assetId)
      .replaceAll("%25owner_steamid%25", ownerSteamId)
      .replaceAll("%25assetid%25", assetId)
    if (!filled.startsWith("steam://rungame/730/") || !filled.includes(PREVIEW)) continue
    if (PLACEHOLDER.test(filled)) continue
    return filled
  }
  return undefined
}

export function inspectLinksFromInventory(
  assets: { assetid?: string; classid?: string; instanceid?: string }[],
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
    const link = resolveInspectLink(description, ownerSteamId, asset.assetid)
    if (link) links.set(asset.assetid, link)
  }
  return links
}
