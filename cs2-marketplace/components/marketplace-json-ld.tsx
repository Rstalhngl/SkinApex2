import { readListingsStore } from "@/lib/listings-store"
import { listingToSkin } from "@/lib/listing-to-skin"

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://skinapex.net"

export async function MarketplaceJsonLd() {
  let listings: Awaited<ReturnType<typeof readListingsStore>>["listings"] = []
  try {
    const store = await readListingsStore()
    listings = store.listings.filter((l) => l.status === "active").slice(0, 12)
  } catch (err) {
    console.error("[json-ld] listings unavailable", err)
  }

  const itemList = listings.map((listing, index) => {
    const skin = listingToSkin(listing)
    const img =
      listing.img?.startsWith("http") ? listing.img
        : skin.image?.startsWith("http") ? skin.image
          : `${siteUrl}/placeholder.svg`
    return {
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: `${skin.type} | ${skin.title}`,
        image: img,
        offers: {
          "@type": "Offer",
          price: listing.priceTry,
          priceCurrency: "TRY",
          availability: "https://schema.org/InStock",
          url: siteUrl,
        },
      },
    }
  })

  const payload = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "SkinApex",
        url: siteUrl,
        description: "CS2 skin marketplace with escrow delivery and live listings.",
      },
      {
        "@type": "Organization",
        name: "SkinApex",
        url: siteUrl,
        email: "abcera@skinapex.net",
      },
      {
        "@type": "ItemList",
        itemListElement: itemList,
      },
    ],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}