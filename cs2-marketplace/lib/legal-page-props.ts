import { cookies } from "next/headers"
import type { LegalDocSlug } from "@/lib/legal-docs"
import { readLegalDoc } from "@/lib/legal-docs"
import { LANG_COOKIE, legalDocLocale, parseLangCookie } from "@/lib/lang-cookie"
import { LEGAL_UPDATED_LABEL, legalPageTitle } from "@/lib/legal-titles"

export async function loadLegalPage(slug: LegalDocSlug) {
  const jar = await cookies()
  const lang = parseLangCookie(jar.get(LANG_COOKIE)?.value)
  const content = await readLegalDoc(slug, lang)
  const locale = legalDocLocale(lang)
  return {
    title: legalPageTitle(slug, lang),
    updatedAt: LEGAL_UPDATED_LABEL[locale],
    content,
  }
}