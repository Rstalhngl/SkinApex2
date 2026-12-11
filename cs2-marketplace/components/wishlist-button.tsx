"use client"

import type { MouseEvent, KeyboardEvent, PointerEvent } from "react"
import { Heart } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import type { WishlistTarget } from "@/lib/wishlist"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"

export function WishlistButton({
  skin,
  className,
  overlay = false,
  revealOnHover = true,
}: {
  skin: WishlistTarget
  className?: string
  /** Sits in the top-right corner of the artwork box. */
  overlay?: boolean
  /** Cards hide the outline heart until hover. The item image keeps it visible. */
  revealOnHover?: boolean
}) {
  const { toggleWishlist, isWished } = useMarket()
  const { t } = useI18n()
  const wished = isWished(skin.listingId)

  const stop = (event: MouseEvent | KeyboardEvent | PointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <>
    {overlay && revealOnHover && !wished && (
      <style>{`
        @media (hover: hover) and (pointer: fine) {
          .wish-art:not([data-wished="true"]) { opacity: 0; }
          .group:hover .wish-art:not([data-wished="true"]),
          .wish-art:not([data-wished="true"]):focus-visible { opacity: 1; }
        }
      `}</style>
    )}
    <button
      data-wished={wished ? "true" : "false"}
      type="button"
      aria-label={t("card.toggleWishlist")}
      aria-pressed={wished}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        stop(event)
        toggleWishlist(skin)
      }}
      onKeyDown={(event) => event.stopPropagation()}
      className={cn(
        overlay
          ? "wish-art pointer-events-auto absolute right-[10px] top-[10px] z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#232839] bg-[#12151F]/80 text-[#9AA1B5] hover:text-[#C6F432] focus-visible:text-[#C6F432]"
          : "inline-flex min-h-11 w-11 items-center justify-center rounded-[14px] border border-[#232839] text-[#9AA1B5] hover:text-[#C6F432]",
        wished && "text-[#C6F432]",
        className,
      )}
    >
      <Heart className={cn("pointer-events-none h-4 w-4", wished && "fill-[#C6F432] text-[#C6F432]")} />
    </button>
    </>
  )
}
