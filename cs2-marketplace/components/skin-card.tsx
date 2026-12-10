"use client"

import Link from "next/link"
import { ExternalLink, Handshake, Heart, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useMarket } from "@/components/market-provider"
import { type Skin, formatPrice, isOwnListing, steamMarketUrl } from "@/lib/skins"
import { getMarketReferencePriceTry } from "@/lib/cs2-api"
import { useCurrency } from "@/lib/currency"
import { FloatWearMarker } from "@/components/float-wear-bar"
import { cn } from "@/lib/utils"
import { useI18n } from "@/lib/i18n"

export function SkinCard({
  skin,
  onInspect,
  onSell,
  onOffer,
}: {
  skin: Skin
  onInspect: (skin: Skin) => void
  onSell?: (skin: Skin) => void
  onOffer?: (skin: Skin) => void
}) {
  const { addToCart, toggleWishlist, isWished, isInCart, listedSkins, steamProfile } = useMarket()
  const { t } = useI18n()
  useCurrency()
  const marketTry = skin.marketHashName ? getMarketReferencePriceTry(skin.marketHashName) : null
  const wished = isWished(skin.listingId)
  const inCart = isInCart(skin.listingId)
  const isOwned = skin.owner === "me"
  const isListed = listedSkins.includes(skin.id)
  const isMyListing = isOwnListing(skin, steamProfile?.steamId)

  return (
    <div
      role="link"
      tabIndex={0}
      className="group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-border bg-card p-4 outline-none transition-colors hover:border-primary/45 focus-visible:ring-2 focus-visible:ring-brand"
      onClick={() => onInspect(skin)}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return
        event.preventDefault()
        onInspect(skin)
      }}
    >
      {skin.discount !== 0 && (
        <span
          className={cn(
            "absolute left-2 top-2 z-10 rounded px-1.5 py-0.5 text-[10px] font-bold",
            skin.discount < 0
              ? "bg-destructive/15 text-destructive"
              : "bg-success/15 text-success",
          )}
        >
          {skin.discount < 0 ? `+${Math.abs(skin.discount)}%` : `-${skin.discount}%`} {t("card.vsMarket")}
        </span>
      )}

      <div className={cn(
        "flex items-center justify-between text-[11px] text-muted-foreground",
        skin.discount !== 0 && "mt-5",
      )}>
        <span className="font-semibold">{skin.exterior}</span>
        <div className="flex items-center gap-1.5">
          {isOwned && (
            <span className={cn(
              "rounded px-1.5 py-0.5 font-bold text-[10px]",
              isListed
                ? "bg-success/15 text-success"
                : "bg-primary/15 text-primary",
            )}>
              {isListed ? t("sell.listedBadge") : t("sell.ownedBadge")}
            </span>
          )}
        </div>
      </div>

      {/* Weapon image with wear overlay */}
      <div className="relative my-2.5 flex h-[120px] items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={skin.img || "/placeholder.svg"}
          alt={`${skin.type} | ${skin.title}`}
          className="max-h-full max-w-[85%] object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.5)]"
          referrerPolicy="no-referrer"
          loading="lazy"
        />
      </div>

      {/* Float bar */}
      {skin.hasFloat !== false && (
        <div className="mb-1.5">
          <FloatWearMarker float={skin.float} showValue valueLabel={t("card.float")} />
        </div>
      )}

      {skin.stickers.length > 0 && (
      <div className="mb-1.5 flex gap-1">
        {skin.stickers.map((sticker, i) => (
          <span
            key={i}
            className="flex h-[22px] w-[22px] items-center justify-center rounded border border-primary/20 bg-primary/[0.08]"
            title={sticker.name}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sticker.img}
              alt={sticker.name}
              className="h-[18px] w-[18px] object-contain"
              referrerPolicy="no-referrer"
              loading="lazy"
            />
          </span>
        ))}
      </div>
      )}

      <div>
        {(skin.isST || skin.isSV) && (
        <div className="mb-1 flex gap-1">
          {skin.isST && (
            <span className="rounded border border-stattrak/30 bg-stattrak/15 px-1 py-px text-[9px] font-extrabold text-stattrak">
              StatTrak™
            </span>
          )}
          {skin.isSV && (
            <span className="rounded border border-souvenir/30 bg-souvenir/15 px-1 py-px text-[9px] font-extrabold text-souvenir">
              Souvenir
            </span>
          )}
        </div>
        )}
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span className="truncate">{skin.type}</span>
          <div className="flex items-center gap-1">
            {skin.phase && (
              <span className="rounded bg-primary/20 px-1 py-px text-[9px] font-bold text-primary">{skin.phase}</span>
            )}
            {skin.patternSeed !== undefined && skin.hasFloat !== false && (
              <span className="rounded bg-border px-1 py-px text-[9px] text-muted-foreground">#{skin.patternSeed}</span>
            )}
          </div>
        </div>
        <div className="truncate text-sm font-semibold text-foreground">{skin.title}</div>
        <div className="mt-2.5 flex items-end justify-between gap-2 border-t border-border pt-2">
          <div className="min-w-0">
            {marketTry != null && (
              <span className="block truncate text-[13px] text-[#B4BAD0]">
                {t("card.marketPrice")} {formatPrice(marketTry)}
              </span>
            )}
            {skin.sellerName && (
              <span className="block truncate text-[11px] text-muted-foreground">{skin.sellerName}</span>
            )}
          </div>
          <span className="shrink-0 text-sm font-semibold text-brand">{formatPrice(skin.price)}</span>
        </div>
      </div>

      <div className="mt-auto flex flex-col gap-1.5 pt-3" onClick={(e) => e.stopPropagation()}>
        {isMyListing ? (
          <Link
            href="/sell#active-listings"
            className="flex min-h-11 w-full items-center justify-center rounded-[12px] border border-[#232839] bg-[#1A1F33] text-sm font-semibold text-brand"
          >
            {t("sell.yourListing")}
          </Link>
        ) : isOwned ? (
          <Button
            onClick={() => onSell?.(skin)}
            className={cn(
              "h-8 w-full text-xs font-semibold",
              isListed
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            <Tag className="mr-1 h-3.5 w-3.5" />
            {isListed ? t("sell.delist") : t("sell.list")}
          </Button>
        ) : (
          <div className="flex gap-1.5">
            <Button
              onClick={() => addToCart(skin)}
              className="h-8 flex-1 bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {inCart ? t("card.inCart") : t("card.addToCart")}
            </Button>
            <button
              onClick={() => toggleWishlist(skin)}
              aria-label={t("card.toggleWishlist")}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-md border bg-input transition-colors",
                wished ? "border-favorite" : "border-border hover:border-favorite",
              )}
            >
              <Heart className={cn("h-4 w-4", wished ? "fill-favorite text-favorite" : "text-muted-foreground")} />
            </button>
          </div>
        )}
        {!isOwned && !isMyListing && onOffer && (
          <button
            onClick={() => onOffer(skin)}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-primary/30 bg-primary/10 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
          >
            <Handshake className="h-3 w-3" />
            {t("offer.makeOffer")}
          </button>
        )}
        {!isMyListing && (
          <a
            href={steamMarketUrl(skin.type, skin.title, skin.exterior, skin.hasFloat, skin.marketHashName)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-border bg-input py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
            onClick={(e) => e.stopPropagation()}
          >
            {t("card.viewOnMarket")}
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  )
}
