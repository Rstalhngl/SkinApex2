export type WishlistTarget = {
  listingId?: string
  sellerId?: string
  type: string
  title: string
  price: number
}

/** Adding an id that is already saved leaves the list unchanged. */
export function addWishlistId(ids: string[], listingId: string): string[] {
  if (!listingId || ids.includes(listingId)) return ids
  return [...ids, listingId]
}

/** Removing an id that is not saved leaves the list unchanged. */
export function removeWishlistId(ids: string[], listingId: string): string[] {
  if (!listingId || !ids.includes(listingId)) return ids
  return ids.filter((id) => id !== listingId)
}

export function toggleWishlistId(ids: string[], listingId: string): { ids: string[]; added: boolean } {
  if (ids.includes(listingId)) return { ids: removeWishlistId(ids, listingId), added: false }
  return { ids: addWishlistId(ids, listingId), added: true }
}
