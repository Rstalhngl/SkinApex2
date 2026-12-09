import type { Metadata } from "next"
import { LegalDocView } from "@/components/legal-doc-view"
import { loadLegalPage } from "@/lib/legal-page-props"

export const metadata: Metadata = {
  title: "Privacy Policy — SkinApex",
  description: "SkinApex privacy and KVKK policy.",
}

export default async function Page() {
  const props = await loadLegalPage("kvkk-gizlilik")
  return <LegalDocView {...props} />
}