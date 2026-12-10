import type { Metadata } from "next"
import { ItemPage } from "@/components/item-page"
import { getActiveListingsFromStore } from "@/lib/listings-store"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ listingId: string }>
}): Promise<Metadata> {
  const { listingId } = await params
  try {
    const listings = await getActiveListingsFromStore()
    const listing = listings.find((item) => item.id === listingId)
    if (!listing) {
      return {
        title: "Listing unavailable",
        description: "This SkinApex listing was sold or removed.",
      }
    }
    const name = listing.name || listing.marketHashName || "CS2 skin"
    return {
      title: name,
      description: `Buy ${name} on SkinApex. The seller delivers with a Steam trade.`,
    }
  } catch {
    return { title: "Listing", description: "CS2 skin listing on SkinApex." }
  }
}

export default async function ListingItemPage({
  params,
}: {
  params: Promise<{ listingId: string }>
}) {
  const { listingId } = await params
  return <ItemPage listingId={listingId} />
}
