"use client"

import { useEffect, useState } from "react"

/** Example searches, shown in the bar the way a marketplace types them out. */
const QUERIES = [
  "AK-47 | Redline",
  "AWP | Dragon Lore",
  "Karambit | Doppler",
  "M4A4 | Howl",
  "Sport Gloves | Vice",
  "Butterfly Knife | Fade",
  "AWP | Asiimov",
  "AK-47 | Vulcan",
  "Desert Eagle | Blaze",
  "M4A1-S | Printstream",
  "Glock-18 | Fade",
  "USP-S | Kill Confirmed",
]

/**
 * Types a search, holds it, then moves to the next one.
 * Returns the text to paint while the field is empty.
 */
export function useTypedSearchPlaceholder(active: boolean): string {
  const [text, setText] = useState(QUERIES[0])

  useEffect(() => {
    if (!active) return

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduce) {
      let index = 0
      setText(QUERIES[0])
      const id = window.setInterval(() => {
        index = (index + 1) % QUERIES.length
        setText(QUERIES[index])
      }, 2800)
      return () => window.clearInterval(id)
    }

    let query = 0
    let count = QUERIES[0].length
    let deleting = false
    let holding = true
    let timer = 0

    const tick = () => {
      const full = QUERIES[query]
      if (holding) {
        holding = false
        deleting = true
        timer = window.setTimeout(tick, 1700)
        return
      }
      if (!deleting) {
        count += 1
        setText(full.slice(0, count))
        if (count >= full.length) {
          holding = true
          timer = window.setTimeout(tick, 1700)
          return
        }
        timer = window.setTimeout(tick, 46)
        return
      }
      count -= 1
      setText(full.slice(0, Math.max(0, count)))
      if (count <= 0) {
        deleting = false
        query = (query + 1) % QUERIES.length
        timer = window.setTimeout(tick, 320)
        return
      }
      timer = window.setTimeout(tick, 22)
    }

    timer = window.setTimeout(tick, 1700)
    return () => window.clearTimeout(timer)
  }, [active])

  return text
}
