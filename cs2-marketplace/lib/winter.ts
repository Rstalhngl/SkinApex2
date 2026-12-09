/**
 * Northern-hemisphere meteorological winter.
 * 1 December through the last day of February, in the viewer's local calendar.
 */
export function isWinterSeason(date = new Date()): boolean {
  const month = date.getMonth()
  return month === 11 || month === 0 || month === 1
}
