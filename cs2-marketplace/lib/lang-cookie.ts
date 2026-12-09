import type { Lang } from "@/lib/i18n"

export const LANG_COOKIE = "skinapex-lang"
const VALID: Lang[] = ["en", "tr", "de", "ru", "pl", "pt", "es", "fr", "zh"]

export function parseLangCookie(value: string | undefined | null): Lang {
  const v = value?.trim() as Lang | undefined
  if (v && VALID.includes(v)) return v
  return "tr"
}

/** Legal docs: Turkish for tr; English for all other site languages. */
export function legalDocLocale(lang: Lang): "tr" | "en" {
  return lang === "tr" ? "tr" : "en"
}