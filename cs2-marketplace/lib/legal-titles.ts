import type { Lang } from "@/lib/i18n"
import type { LegalDocSlug } from "@/lib/legal-docs"
import { legalDocLocale } from "@/lib/lang-cookie"

const TR: Record<LegalDocSlug, string> = {
  "kullanim-kosullari": "Kullanıcı Sözleşmesi",
  "p2p-satici-sozlesmesi": "P2P Satıcı Sözleşmesi",
  "kvkk-gizlilik": "KVKK ve Gizlilik Politikası",
  "on-bilgilendirme-formu": "Ön Bilgilendirme Formu",
  "mesafeli-satis-sozlesmesi": "Mesafeli Satış Sözleşmesi",
}

const EN: Record<LegalDocSlug, string> = {
  "kullanim-kosullari": "Terms of Use",
  "p2p-satici-sozlesmesi": "P2P Seller Agreement",
  "kvkk-gizlilik": "Privacy Policy (KVKK)",
  "on-bilgilendirme-formu": "Pre-Information Form",
  "mesafeli-satis-sozlesmesi": "Distance Sales Agreement",
}

export function legalPageTitle(slug: LegalDocSlug, lang: Lang): string {
  const locale = legalDocLocale(lang)
  return locale === "en" ? EN[slug] : TR[slug]
}

export const LEGAL_UPDATED_LABEL = { tr: "Haziran 2025", en: "June 2025" } as const