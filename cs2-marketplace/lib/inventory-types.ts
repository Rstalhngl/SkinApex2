/**
 * Shared InventoryItem type — used by both client components and the API route.
 * Keeping it here prevents importing from app/api/... in client components,
 * which causes Next.js server/client boundary errors.
 */
export interface InventoryItem {
  assetId: string
  name: string
  marketHashName: string
  tradable: boolean
  marketable: boolean
  img: string
  exterior: string
  rarity: string
  rarityColor: string
  type: string
  stattrak: boolean
  souvenir: boolean
  float?: number
  patternSeed?: number
  phase?: string
  hasFloat?: boolean
  /** steam://rungame/730/... preview link, when Steam sent one. */
  inspectLink?: string
  /** Steam asset_properties rows (wear, pattern, item certificate). Kept so a later backfill does not need Steam. */
  assetProperties?: { propertyid: number; int_value?: string; float_value?: string; string_value?: string }[]
  /** Description "Inspect in Game" actions, including the %propid:6% template. */
  inspectActions?: { name?: string; link?: string }[]
  marketActions?: { name?: string; link?: string }[]
}
