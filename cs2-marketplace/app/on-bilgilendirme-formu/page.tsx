import type { Metadata } from "next"
import { LegalDocView } from "@/components/legal-doc-view"
import { loadLegalPage } from "@/lib/legal-page-props"

export const metadata: Metadata = {
  title: "Pre-Information Form — SkinApex",
  description: "SkinApex pre-contract information form.",
}

export default async function Page() {
  const props = await loadLegalPage("on-bilgilendirme-formu")
  return <LegalDocView {...props} />
}