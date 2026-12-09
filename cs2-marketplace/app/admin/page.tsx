import type { Metadata } from "next"
import { Suspense } from "react"
import { MarketProvider } from "@/components/market-provider"
import { AdminPanel } from "@/components/admin-panel"

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
}

export default function AdminPage() {
  return (
    <Suspense>
      <MarketProvider>
        <AdminPanel />
      </MarketProvider>
    </Suspense>
  )
}
