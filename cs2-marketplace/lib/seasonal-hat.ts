export type SeasonalHatMode = "auto" | "on" | "off"

/** December 1 through January 6, in the viewer's local calendar. */
export function isSantaHatSeason(date = new Date()): boolean {
  const month = date.getMonth()
  const day = date.getDate()
  if (month === 11) return true
  if (month === 0) return day <= 6
  return false
}

export function seasonalHatMode(value = process.env.NEXT_PUBLIC_SEASONAL_HAT): SeasonalHatMode {
  const mode = value?.trim().toLowerCase()
  if (mode === "on" || mode === "off") return mode
  return "auto"
}

export function showSeasonalHat(date = new Date(), value = process.env.NEXT_PUBLIC_SEASONAL_HAT): boolean {
  const mode = seasonalHatMode(value)
  if (mode === "on") return true
  if (mode === "off") return false
  return isSantaHatSeason(date)
}
