"use client"

import { useEffect, useState } from "react"
import { showSeasonalHat } from "@/lib/seasonal-hat"

/**
 * Seasonal Santa hat worn on the "S" of the wordmark. The artwork is a transparent PNG
 * (public/santa-hat.png, 168x146). Its fur band's bottom-center point sits at 60% / 60.5%
 * of the image, and that point is pinned just inside the top of the S so the fur covers the
 * S's top curve while the red tail and pom hang down to the lower left.
 * Sized in em so it scales with the wordmark.
 */
export function SeasonalHat() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    setShow(showSeasonalHat())
  }, [])
  if (!show) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/santa-hat.png"
      alt=""
      aria-hidden="true"
      draggable={false}
      data-seasonal-hat
      width={168}
      height={146}
      className="pointer-events-none absolute select-none"
      style={{
        left: "50%",
        top: "0.52em",
        width: "1.25em",
        height: "auto",
        transform: "translate(-60%, -60.5%)",
      }}
    />
  )
}
