import type { Listing } from "@/lib/listing-types"
import { listingToSkin } from "@/lib/listing-to-skin"
import type { Skin } from "@/lib/skins"

export function cartFromListingIds(ids: string[], listings: Listing[]): Skin[] {
  if (ids.length === 0) return []
  const active = new Map(
    listings.filter((l) => l.status === "active").map((l) => [l.id, l] as const),
  )
  const cart: Skin[] = []
  for (const id of ids) {
    const listing = active.get(id)
    if (listing) cart.push(listingToSkin(listing))
  }
  return cart
}

export function mergeCartListingIds(local: string[], server: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const id of [...local, ...server]) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}

export function cartListingIds(cart: Skin[]): string[] {
  return cart.map((skin) => skin.listingId).filter((id): id is string => !!id)
}

export function mergeCartSkin(cart: Skin[], skin: Skin): Skin[] {
  if (!skin.listingId) return cart
  if (cart.some((item) => item.listingId === skin.listingId)) return cart
  return [...cart, skin]
}

export function removeCartListing(cart: Skin[], listingId: string): Skin[] {
  return cart.filter((item) => item.listingId !== listingId)
}
