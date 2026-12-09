import type { Metadata } from "next"
import { LegalDocView } from "@/components/legal-doc-view"
import { loadLegalPage } from "@/lib/legal-page-props"

export const metadata: Metadata = {
  title: "Terms of Use — SkinApex",
  description: "SkinApex user agreement.",
}

export default async function Page() {
  const props = await loadLegalPage("kullanim-kosullari")
  return <LegalDocView {...props} />
}