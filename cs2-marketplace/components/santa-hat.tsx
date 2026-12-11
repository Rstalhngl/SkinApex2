"use client"

import { useEffect, useState } from "react"
import { showSeasonalHat } from "@/lib/seasonal-hat"

/** Red hat with a white trim and pom, tilted onto the capital A. */
export function SeasonalHat() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    setShow(showSeasonalHat())
  }, [])
  if (!show) return null
  return (
    <svg
      aria-hidden="true"
      data-seasonal-hat
      viewBox="0 0 64 56"
      className="pointer-events-none absolute -left-[0.05em] bottom-[0.68em] h-[0.95em] w-[1em]"
      style={{ transform: "rotate(15deg)", transformOrigin: "30% 100%" }}
    >
      <path d="M14 44c5-13 13-24 28-28 5 7 3 14-3 18-7 5-14 8-19 12-2 1-5 0-6-2z" fill="#B71C1C" />
      <path d="M12 46c6-16 16-30 34-32 2 7-1 13-8 17-9 5-16 8-21 14-2 2-4 2-5 1z" fill="#D32F2F" />
      <path d="M44 15c9 0 16 6 16 12 0 4-3 7-7 7-3 0-5-2-5-5 0-3-1-8-4-14z" fill="#D32F2F" />
      <path d="M48 18c5 2 8 6 7 10" fill="none" stroke="#B71C1C" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="24" cy="47" rx="16" ry="6.5" fill="#FFFFFF" />
      <circle cx="10" cy="47" r="5.6" fill="#FFFFFF" />
      <circle cx="20" cy="44.5" r="6" fill="#F4F4F4" />
      <circle cx="30" cy="47" r="5.6" fill="#FFFFFF" />
      <circle cx="38" cy="49" r="4.6" fill="#FFFFFF" />
      <circle cx="58" cy="26" r="7" fill="#FFFFFF" />
      <circle cx="56" cy="24.5" r="2.4" fill="#E6E6E6" />
    </svg>
  )
}
