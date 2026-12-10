import { Suspense } from "react"
import { MarketProvider } from "@/components/market-provider"

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <MarketProvider>{children}</MarketProvider>
    </Suspense>
  )
}
