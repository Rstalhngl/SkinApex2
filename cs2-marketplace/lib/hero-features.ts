import { categoryOf, RARITY_COLOR, type CategoryKey, type Rarity, type Skin } from "@/lib/skins"
import { skinLabel, skinMarketNames, type CatalogSkin, type WeaponCatalogEntry } from "@/lib/weapon-catalog"

/** Same violet already used on the home hero mark. Unknown rarities fall back to it. */
export const HERO_NEUTRAL_GLOW = "#8B7CFF"

const POOL_LIMIT = 20
const PER_WEAPON = 2
const SLIDE_COUNT = 4

const CATALOG_RARITY: Record<string, Rarity> = {
  "#5e98d9": "industrial",
  "#4b69ff": "milspec",
  "#8847ff": "restricted",
  "#d32ce6": "classified",
  "#eb4b4b": "covert",
  "#e4ae39": "contraband",
}

export type HeroFeature = {
  id: string
  name: string
  search: string
  weapon: string
  category: CategoryKey
  image: string
  glow: string
  price: number
  priceKind: "live" | "ref"
  listingId?: string
}

type LiveGroup = {
  low: number
  high: number
  listingId?: string
  image: string
  rarity: Rarity
  weapon: string
  title: string
}

/** Wear and the star prefix are not part of the finish identity. StatTrak stays distinct. */
export function heroBaseName(name: string): string {
  return name
    .replace(/★/g, "")
    .replace(/\s*\((Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle-Scarred)\)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

export function heroImageOk(src?: string | null): src is string {
  return !!src && !src.endsWith("placeholder.svg")
}

function weaponCategory(weapon: string): CategoryKey | null {
  const category = categoryOf(weapon)
  if (!category || category === "sticker" || category === "music" || category === "agent") return null
  if (/(patch|case|capsule|package|graffiti|charm)/i.test(weapon)) return null
  return category
}

function glowFor(rarity: Rarity | null, color?: string): string {
  if (rarity) return RARITY_COLOR[rarity]
  const mapped = color ? CATALOG_RARITY[color.toLowerCase()] : undefined
  return mapped ? RARITY_COLOR[mapped] : HERO_NEUTRAL_GLOW
}

function ranked(refPrice: number | null, liveHigh: number | null): number | null {
  const ref = refPrice != null && refPrice > 0 ? refPrice : null
  const live = liveHigh != null && liveHigh > 0 ? liveHigh : null
  if (ref == null && live == null) return null
  return Math.max(ref ?? 0, live ?? 0)
}

/**
 * Most expensive weapons with a real price and a real image.
 * At most two finishes per weapon, and at most 20 items.
 */
export function collectHeroCandidates(input: {
  listings: Pick<Skin, "type" | "title" | "img" | "price" | "rarity" | "marketHashName" | "listingId">[]
  catalog: Record<string, WeaponCatalogEntry> | null
  quote: (weapon: string, skin: CatalogSkin) => number | null
}): HeroFeature[] {
  const liveByName = new Map<string, LiveGroup>()
  for (const skin of input.listings) {
    const category = weaponCategory(skin.type)
    if (!category || !heroImageOk(skin.img) || !(skin.price > 0)) continue
    const key = heroBaseName(skin.marketHashName || `${skin.type} | ${skin.title}`)
    const prev = liveByName.get(key)
    if (!prev) {
      liveByName.set(key, {
        low: skin.price,
        high: skin.price,
        listingId: skin.listingId,
        image: skin.img,
        rarity: skin.rarity,
        weapon: skin.type,
        title: skin.title,
      })
      continue
    }
    if (skin.price < prev.low) {
      prev.low = skin.price
      prev.listingId = skin.listingId || prev.listingId
    }
    if (skin.price > prev.high) prev.high = skin.price
  }

  const features = new Map<string, HeroFeature & { rank: number }>()
  const consumed = new Set<string>()

  if (input.catalog) {
    for (const [weapon, entry] of Object.entries(input.catalog)) {
      const category = weaponCategory(weapon)
      if (!category) continue
      for (const skin of entry.skins) {
        if (!heroImageOk(skin.image)) continue
        const names = skinMarketNames(weapon, skin).map(heroBaseName)
        const key = names[0]
        if (!key) continue
        const live = names.map((name) => liveByName.get(name)).find(Boolean)
        const refPrice = input.quote(weapon, skin)
        const rank = ranked(refPrice, live?.high ?? null)
        if (rank == null) continue
        const label = skinLabel(skin)
        const price = live ? live.low : refPrice
        if (price == null || price <= 0) continue
        for (const name of names) {
          if (liveByName.has(name)) consumed.add(name)
        }
        features.set(key, {
          id: key,
          name: `${weapon} | ${label}`,
          search: label,
          weapon,
          category,
          image: skin.image,
          glow: glowFor(live?.rarity ?? null, skin.color),
          price,
          priceKind: live ? "live" : "ref",
          listingId: live?.listingId,
          rank,
        })
      }
    }
  }

  for (const [key, live] of liveByName) {
    if (consumed.has(key)) continue
    const category = weaponCategory(live.weapon)
    if (!category) continue
    const rank = ranked(null, live.high)
    if (rank == null) continue
    features.set(key, {
      id: key,
      name: `${live.weapon} | ${live.title}`,
      search: live.title,
      weapon: live.weapon,
      category,
      image: live.image,
      glow: glowFor(live.rarity),
      price: live.low,
      priceKind: "live",
      listingId: live.listingId,
      rank,
    })
  }

  const sorted = [...features.values()].sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name))
  const perWeapon = new Map<string, number>()
  const pool: HeroFeature[] = []
  for (const item of sorted) {
    const count = perWeapon.get(item.weapon) ?? 0
    if (count >= PER_WEAPON) continue
    perWeapon.set(item.weapon, count + 1)
    const { rank: _rank, ...feature } = item
    pool.push(feature)
    if (pool.length >= POOL_LIMIT) break
  }
  return pool
}

export function shuffleHeroPool<T>(items: T[], seed: number): T[] {
  const out = items.slice()
  let state = seed >>> 0 || 1
  const random = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = out[i]
    out[i] = out[j]
    out[j] = swap
  }
  return out
}

/** Four slide picks. Repeats only when the pool is shorter than four, and never as neighbors when that is possible. */
export function heroSlidePicks<T>(pool: T[]): T[] {
  if (pool.length === 0) return []
  if (pool.length === 1) return [pool[0], pool[0], pool[0], pool[0]]
  if (pool.length === 2) return [pool[0], pool[1], pool[0], pool[1]]
  if (pool.length === 3) return [pool[0], pool[1], pool[2], pool[1]]
  return pool.slice(0, SLIDE_COUNT)
}
