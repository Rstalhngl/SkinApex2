import { promises as fs } from "fs"
import path from "path"
import type { Lang } from "@/lib/i18n"
import { legalDocLocale } from "@/lib/lang-cookie"

const LEGAL_DIR = path.join(process.cwd(), "content", "legal")

export type LegalDocSlug =
  | "kullanim-kosullari"
  | "p2p-satici-sozlesmesi"
  | "kvkk-gizlilik"
  | "on-bilgilendirme-formu"
  | "mesafeli-satis-sozlesmesi"

export async function readLegalDoc(
  slug: LegalDocSlug,
  lang: Lang = "tr",
): Promise<string> {
  const locale = legalDocLocale(lang)
  const suffix = locale === "en" ? "-en" : ""
  const filePath = path.join(LEGAL_DIR, `${slug}${suffix}.md`)
  try {
    return await fs.readFile(filePath, "utf-8")
  } catch {
    if (suffix) {
      return fs.readFile(path.join(LEGAL_DIR, `${slug}.md`), "utf-8")
    }
    throw new Error(`legal_doc_missing:${slug}`)
  }
}
