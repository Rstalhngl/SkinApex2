const STEAM64_RE = /^\d{17}$/

/** Persona name suitable to show. A raw 64-bit Steam ID is not a name. */
export function usableSteamName(name: string | null | undefined, steamId: string): string | null {
  const trimmed = name?.trim() ?? ""
  if (!trimmed || trimmed === steamId || STEAM64_RE.test(trimmed)) return null
  return trimmed
}