export type CatalogSkin = {
  pattern: string
  phase?: string
  image: string
  color: string
}

export function skinLabel(skin: Pick<CatalogSkin, "pattern" | "phase">): string {
  return skin.phase ? `${skin.pattern} (${skin.phase})` : skin.pattern
}

const PHASE_PRESTIGE = [
  "Black Pearl",
  "Ruby",
  "Sapphire",
  "Emerald",
  "Phase 2",
  "Phase 1",
  "Phase 4",
  "Phase 3",
]

/** Rare finishes lead when two skins share the same market floor. */
export function phaseRank(phase?: string): number {
  if (!phase) return 0
  const index = PHASE_PRESTIGE.indexOf(phase)
  return index === -1 ? 0 : PHASE_PRESTIGE.length - index
}

/** Highest known market floor wins. Missing prices sort last. */
export function compareSkinPrice(a: number | null, b: number | null): number {
  if (a == null && b == null) return 0
  if (a == null) return 1
  if (b == null) return -1
  return b - a
}
