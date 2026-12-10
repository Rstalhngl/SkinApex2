export type ListingStatus = "active" | "sold" | "cancelled" | "pending_deposit"

export interface Listing {
  id: string
  sellerId: string
  sellerName: string
  sellerAvatar?: string
  assetId: string
  /** Bot inventory asset ID after seller deposit (trade bot mode). */
  botAssetId?: string
  name: string
  marketHashName: string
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
  /** Steam csgo_econ_action_preview link (steam://run/730/ or steam://rungame/730/), when the listing has one. */
  inspectLink?: string
  priceTry: number
  commissionRate: number
  netToSeller: number
  status: ListingStatus
  listedAt: number
  soldAt?: number
}

export interface ListingsStore {
  listings: Listing[]
  nextId: number
}
