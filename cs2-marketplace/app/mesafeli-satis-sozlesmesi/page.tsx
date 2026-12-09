import type { Metadata } from "next"
import { LegalDocView } from "@/components/legal-doc-view"
import { loadLegalPage } from "@/lib/legal-page-props"

export const metadata: Metadata = {
  title: "Distance Sales Agreement — SkinApex",
  description: "SkinApex distance sales contract.",
}

export default async function Page() {
  const props = await loadLegalPage("mesafeli-satis-sozlesmesi")
  return <LegalDocView {...props} />
}