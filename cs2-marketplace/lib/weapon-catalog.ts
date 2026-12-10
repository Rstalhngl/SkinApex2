import { getMarketFloorPriceTry } from "@/lib/cs2-api"
import { skinMarketNames, type CatalogSkin } from "@/lib/skin-order"

export type { CatalogSkin } from "@/lib/skin-order"
export { compareSkinPrice, phaseRank, skinLabel, skinMarketNames } from "@/lib/skin-order"

export type WeaponCatalogEntry = {
  base: string | null
  skins: CatalogSkin[]
}

let catalogPromise: Promise<Record<string, WeaponCatalogEntry>> | null = null

export function loadWeaponCatalog(): Promise<Record<string, WeaponCatalogEntry>> {
  if (!catalogPromise) {
    catalogPromise = fetch("/weapon-skins.json").then((res) => {
      if (!res.ok) throw new Error("weapon catalog")
      return res.json() as Promise<Record<string, WeaponCatalogEntry>>
    })
  }
  return catalogPromise
}

export function skinFloorPrice(weapon: string, skin: CatalogSkin): number | null {
  for (const name of skinMarketNames(weapon, skin)) {
    const price = getMarketFloorPriceTry(name)
    if (price != null) return price
  }
  return null
}

/** Price used to order the category row. A phase with no own quote uses its finish family floor. */
export function skinQuotePrice(weapon: string, skin: CatalogSkin): number | null {
  const own = skinFloorPrice(weapon, skin)
  if (own != null) return own
  if (!skin.phase) return null
  return getMarketFloorPriceTry(`${weapon} | ${skin.pattern}`)
}
