"use client"

import { useEffect, useId, useState } from "react"
import { showSeasonalHat } from "@/lib/seasonal-hat"

/** Red hat with a white trim and pom, tilted onto the capital A. */
export function SeasonalHat() {
  const [show, setShow] = useState(false)
  const uid = useId().replace(/:/g, "")
  const redId = `skinapexSantaRed${uid}`
  const furId = `skinapexSantaFur${uid}`
  useEffect(() => {
    setShow(showSeasonalHat())
  }, [])
  if (!show) return null
  return (
    <svg
      aria-hidden="true"
      data-seasonal-hat
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 76 56"
      className="pointer-events-none absolute"
      style={{
        width: "1.8em",
        height: "calc(1.8em * 56 / 76)",
        left: "calc(50% - 1.8em * 30 / 76)",
        top: "calc(0.24em - 1.8em * 48 / 76)",
        transform: "rotate(9deg)",
        transformOrigin: "39.47% 74.11%",
      }}
    >
      <defs>
        <linearGradient id={redId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F24B40" />
          <stop offset="1" stopColor="#C2231F" />
        </linearGradient>
        <linearGradient id={furId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DDE3EC" />
        </linearGradient>
      </defs>
      <path d="M10 40 C9 22 20 7 36 7 C52 7 62 19 67 36 C68 40 68 43 67 45 L52 41 Z" fill={`url(#${redId})`} />
      <path d="M42 7.5 C56 10 64 22 67 36 C68 40 68 43 67 45 L52 41 L47 41 C51 28 50 16 42 7.5 Z" fill="#8E1511" opacity="0.32" />
      <path d="M14 37 C14 24 20 13 31 9.5 C23 16 19 26 19 37 Z" fill="#FFFFFF" opacity="0.2" />
      <rect x="4" y="35" width="52" height="13" rx="6.5" fill={`url(#${furId})`} />
      <path d="M10 46.5 H50" stroke="#C9D1DD" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      <circle cx="67" cy="46" r="7" fill={`url(#${furId})`} />
      <circle cx="64.5" cy="43.5" r="2.2" fill="#FFFFFF" opacity="0.85" />
    </svg>
  )
}
