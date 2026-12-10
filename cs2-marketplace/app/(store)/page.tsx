import { Marketplace } from "@/components/marketplace"
import { MarketplaceJsonLd } from "@/components/marketplace-json-ld"

export default function Home() {
  return (
    <>
      <MarketplaceJsonLd />
      <Marketplace view="home" />
    </>
  )
}
