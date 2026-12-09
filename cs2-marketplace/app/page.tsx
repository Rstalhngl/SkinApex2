import { Suspense } from "react"
import { MarketProvider } from "@/components/market-provider"
import { Marketplace } from "@/components/marketplace"
import { MarketplaceJsonLd } from "@/components/marketplace-json-ld"

export default function Home() {
  return (
    <>
      <MarketplaceJsonLd />
      <Suspense>
        <MarketProvider>
          <Marketplace />
        </MarketProvider>
      </Suspense>
    </>
  )
}
