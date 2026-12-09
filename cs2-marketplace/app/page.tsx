import { Suspense } from "react"
import { MarketProvider } from "@/components/market-provider"
import { Marketplace } from "@/components/marketplace"

export default function Home() {
  return (
    <Suspense>
      <MarketProvider>
        <Marketplace />
      </MarketProvider>
    </Suspense>
  )
}
