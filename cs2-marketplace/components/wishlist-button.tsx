"use client"

import type { MouseEvent, KeyboardEvent } from "react"
import { Heart } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import type { WishlistTarget } from "@/lib/wishlist"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"

export function WishlistButton({
  skin,
  className,
  overlay = false,
}: {
  skin: WishlistTarget
  className?: string
  /** Corner control on a card. Hidden until hover on devices that can hover, unless it is already saved. */
  overlay?: boolean
}) {
  const { toggleWishlist, isWished } = useMarket()
  const { t } = useI18n()
  const wished = isWished(skin.listingId)

  const stop = (event: MouseEvent | KeyboardEvent) => {
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <>
    {overlay && !wished && (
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
      onClick={(event) => {
        stop(event)
        toggleWishlist(skin)
      }}
      onKeyDown={(event) => event.stopPropagation()}
      className={cn(
        overlay
          ? "wish-art absolute right-1.5 top-1.5 z-20 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0D14]/75"
          : "inline-flex min-h-11 w-11 items-center justify-center rounded-[14px] border border-[#232839]",
        className,
      )}
    >
      <Heart className={cn("h-4 w-4", wished ? "fill-[#C6F432] text-[#C6F432]" : "text-[#EEF0F7]")} />
    </button>
    </>
  )
}
