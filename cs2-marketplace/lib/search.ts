/** Forgiving marketplace search. Punctuation and wear prefixes are ignored; every token must match. */

const ALIASES: Record<string, readonly string[]> = {
  ak: ["ak47"],
  m4: ["m4a1s", "m4a4"],
  m4a1: ["m4a1s", "m4a4"],
  deagle: ["deserteagle"],
  kara: ["karambit"],
  karambit: ["karambit"],
  bfk: ["butterflyknife"],
  awp: ["awp"],
  glock: ["glock"],
  usp: ["usps"],
  glove: ["gloves", "handwraps"],
  gloves: ["gloves", "handwraps"],
  st: ["stattrak"],
  stattrak: ["stattrak"],
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "")
}

export function searchTokens(query: string): string[] {
  return query
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

function tokenHits(token: string, haystack: string): boolean {
  const aliases = ALIASES[token]
  if (aliases) return aliases.some((alias) => haystack.includes(alias))
  return haystack.includes(token)
}

export function searchHaystack(...parts: Array<string | null | undefined>): string {
  return normalizeSearchText(parts.filter((part): part is string => !!part).join(" "))
}

/** 0 misses. 3 exact, 2 prefix, 1 contains. */
export function scoreSearch(query: string, ...parts: Array<string | null | undefined>): number {
  const tokens = searchTokens(query)
  if (tokens.length === 0) return 0
  const haystack = searchHaystack(...parts)
  if (!haystack || !tokens.every((token) => tokenHits(token, haystack))) return 0
  const compact = normalizeSearchText(query)
  if (haystack === compact) return 3
  if (compact && (haystack.startsWith(compact) || parts.some((part) => {
    const field = normalizeSearchText(part ?? "")
    return field === compact || field.startsWith(compact)
  }))) return 2
  return 1
}

export function matchesSearch(query: string, ...parts: Array<string | null | undefined>): boolean {
  return scoreSearch(query, ...parts) > 0
}

const WEAR_SUFFIX = /\s*\((factory new|minimal wear|field-tested|well-worn|battle-scarred)\)\s*$/i

export type SearchSuggestion = {
  key: string
  name: string
  image: string
  price: number
  listingId: string
}

export function collectSearchSuggestions(
  items: Array<{
    id: string
    name: string
    type: string
    img?: string
    price: number
    stattrak?: boolean
    souvenir?: boolean
    marketHashName?: string
  }>,
  query: string,
  limit = 8,
): SearchSuggestion[] {
  if (!searchTokens(query).length) return []
  const groups = new Map<string, SearchSuggestion & { score: number }>()
  for (const item of items) {
    const score = scoreSearch(
      query,
      item.marketHashName,
      item.name,
      item.type,
      item.stattrak ? "StatTrak" : "",
      item.souvenir ? "Souvenir" : "",
    )
    if (score <= 0) continue
    const name = item.name.replace(WEAR_SUFFIX, "").trim() || item.name
    const key = searchHaystack(item.stattrak ? "stattrak" : "", item.souvenir ? "souvenir" : "", name)
    const prev = groups.get(key)
    if (!prev) {
      groups.set(key, {
        key,
        name,
        image: item.img || "/placeholder.svg",
        price: item.price,
        listingId: item.id,
        score,
      })
      continue
    }
    if (score > prev.score) prev.score = score
    if (item.price < prev.price) {
      prev.price = item.price
      prev.listingId = item.id
      prev.image = item.img || prev.image
    }
  }
  return [...groups.values()]
    .sort((a, b) => b.score - a.score || a.price - b.price || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ score: _score, ...suggestion }) => suggestion)
}
