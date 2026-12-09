import type { Metadata } from "next"
import { LegalDocView } from "@/components/legal-doc-view"
import { loadLegalPage } from "@/lib/legal-page-props"

export const metadata: Metadata = {
  title: "P2P Seller Agreement — SkinApex",
  description: "SkinApex seller terms for P2P listings.",
}

export default async function Page() {
  const props = await loadLegalPage("p2p-satici-sozlesmesi")
  return <LegalDocView {...props} />
}