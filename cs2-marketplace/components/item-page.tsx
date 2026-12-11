"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { SiteHeader } from "@/components/site-header"
import { CategoryNav } from "@/components/category-nav"
import { LiveTicker } from "@/components/live-ticker"
import { SiteFooter } from "@/components/site-footer"
import { FloatWearMarker } from "@/components/float-wear-bar"
import { OfferDialog } from "@/components/offer-dialog"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { useCurrency } from "@/lib/currency"
import { getActiveListings, subscribeListings, syncListings, updateListingPrice } from "@/lib/listings"
import { listingToSkin } from "@/lib/listing-to-skin"
import type { Listing } from "@/lib/listing-types"
import {
  EXTERIOR_LABELS,
  RARITY_COLOR,
  categoryOf,
  formatPrice,
  isOwnListing,
  type CategoryKey,
  type Exterior,
  type Skin,
} from "@/lib/skins"
import { getMarketReferencePriceTry } from "@/lib/cs2-api"
import { isInspectLink } from "@/lib/inspect-link"
import { WEAR_BANDS } from "@/lib/float-wear"
import { WishlistButton } from "@/components/wishlist-button"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const WEAR_RE = /\s*\((factory new|minimal wear|field-tested|well-worn|battle-scarred)\)\s*$/i

function nameForWear(skin: Skin, wear: Exterior): string {
  const raw = (skin.marketHashName || `${skin.type} | ${skin.title}`).replace(WEAR_RE, "").trim()
  if (skin.hasFloat === false) return raw
  return `${raw} (${EXTERIOR_LABELS[wear]})`
}

function finishBase(skin: Skin): string {
  return (skin.marketHashName || `${skin.type} | ${skin.title}`).replace(WEAR_RE, "").trim().toLowerCase()
}

function sameSkin(a: Skin, b: Skin): boolean {
  return finishBase(a) === finishBase(b) && a.isST === b.isST && a.isSV === b.isSV
}

export function ItemPage({ listingId }: { listingId: string }) {
  const { t } = useI18n()
  useCurrency()
  const router = useRouter()
  const { addToCart, steamProfile, priceRevision } = useMarket()
  const [listings, setListings] = useState<Listing[]>(() => getActiveListings())
  const [ready, setReady] = useState(false)
  const [offering, setOffering] = useState<Skin | null>(null)
  const [editing, setEditing] = useState(false)
  const [priceDraft, setPriceDraft] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let live = true
    syncListings().finally(() => {
      if (!live) return
      setListings([...getActiveListings()])
      setReady(true)
    })
    const unsub = subscribeListings(() => {
      if (live) setListings([...getActiveListings()])
    })
    return () => {
      live = false
      unsub()
    }
  }, [])

  const skins = useMemo(() => listings.map(listingToSkin), [listings])
  const listing = listings.find((item) => item.id === listingId) ?? null
  const skin = skins.find((item) => item.listingId === listingId) ?? null
  const family = useMemo(() => (skin ? skins.filter((item) => sameSkin(item, skin)) : []), [skins, skin])

  useEffect(() => {
    const title = skin ? `${skin.type} | ${skin.title}` : t("item.goneTitle")
    document.title = `${title} — SkinApex`
  }, [skin, t])

  const wearPrices = useMemo(() => {
    const prices = {} as Record<Exterior, number | null>
    for (const band of WEAR_BANDS) {
      const live = family.filter((item) => item.exterior === band.key)
      const lowest = live.length ? Math.min(...live.map((item) => item.price)) : null
      const reference = skin && priceRevision >= 0 ? getMarketReferencePriceTry(nameForWear(skin, band.key)) : null
      prices[band.key] = lowest ?? reference
    }
    return prices
  }, [family, skin, priceRevision])

  const rows = family
    .filter((item) => skin && item.exterior === skin.exterior)
    .sort((a, b) => a.price - b.price || b.listedAt - a.listedAt)

  const category: CategoryKey | null = skin ? categoryOf(skin.type) : null
  const mine = skin ? isOwnListing(skin, steamProfile?.steamId) : false
  const reference = skin?.marketHashName && priceRevision >= 0 ? getMarketReferencePriceTry(skin.marketHashName) : null
  const inspect = isInspectLink(listing?.inspectLink) ? listing.inspectLink : null

  const openPrice = () => {
    if (!listing) return
    setPriceDraft(String(listing.priceTry))
    setEditing(true)
  }

  const savePrice = async () => {
    if (!listing) return
    const priceTry = Math.round((parseFloat(priceDraft) || 0) * 100) / 100
    if (priceTry <= 0) return
    setSaving(true)
    const updated = await updateListingPrice(listing.id, priceTry)
    setSaving(false)
    if (!updated) {
      toast.error(t("listings.priceUpdateFailed"))
      return
    }
    toast.success(t("listings.priceUpdated"))
    setEditing(false)
  }

  return (
    <div className="min-h-screen pb-16 text-[#EEF0F7]">
      <LiveTicker />
      <div className="sticky top-0 z-50">
        <SiteHeader onResetFilters={() => router.push("/")} onShowMyListings={() => router.push("/market")} />
        <CategoryNav
          category={category}
          weapon={skin?.type ?? null}
          onChange={(next) => {
            const query = new URLSearchParams()
            if (next.category) query.set("category", next.category)
            if (next.weapon) query.set("weapon", next.weapon)
            if (next.query) query.set("q", next.query)
            const suffix = query.toString()
            router.push(suffix ? `/market?${suffix}` : "/market")
          }}
        />
      </div>

      <main className="mx-auto w-full max-w-[1520px] px-6 py-6">
        {!ready ? (
          <div className="h-[520px] animate-pulse rounded-[28px] border border-[#232839] bg-[#12151F]" />
        ) : !skin || !listing ? (
          <div className="flex flex-col items-start gap-4 rounded-[28px] border border-[#232839] bg-[#12151F] px-8 py-16">
            <h1 className="font-display text-3xl font-bold">{t("item.goneTitle")}</h1>
            <p className="max-w-md text-sm leading-6 text-[#9AA1B5]">{t("item.goneBody")}</p>
            <Link href="/market" className="inline-flex min-h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-bold text-[#0B0D14]">
              {t("item.backMarket")}
            </Link>
          </div>
        ) : (
          <>
            <nav aria-label={t("item.breadcrumb")} className="mb-4 flex flex-wrap items-center gap-2 text-sm text-[#9AA1B5]">
              <Link href="/market" className="hover:text-[#EEF0F7]">{t("header.market")}</Link>
              {category && (
                <>
                  <span aria-hidden="true">/</span>
                  <Link href={`/market?category=${category}`} className="hover:text-[#EEF0F7]">{t(`category.${category}`)}</Link>
                </>
              )}
              <span aria-hidden="true">/</span>
              <span className="text-[#EEF0F7]">{skin.type} | {skin.title}</span>
            </nav>

            <section className="grid overflow-hidden rounded-[28px] border border-[#232839] bg-[#12151F] lg:grid-cols-2">
              <div
                className="group relative flex min-h-[320px] flex-col lg:min-h-[480px]"
                style={{
                  backgroundColor: "#0B0D14",
                  backgroundImage: "radial-gradient(rgba(238,240,247,0.16) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              >
                <WishlistButton skin={skin} overlay revealOnHover={false} className="right-2 top-2" />
                <div className="z-10 flex flex-wrap items-start justify-between gap-3 p-4 pr-16">
                {skin.hasFloat !== false && (
                  <div className="w-40 max-w-full">
                    <FloatWearMarker float={skin.float} showValue valueLabel={t("card.float")} />
                  </div>
                )}
                <div className="flex gap-2">
                  <span title={t("item.soon3d")}>
                    <button type="button" disabled className="inline-flex min-h-11 cursor-not-allowed items-center rounded-[12px] border border-[#232839] bg-[#12151F]/80 px-3 text-sm font-semibold text-[#9AA1B5]">
                      {t("item.show3d")}
                    </button>
                  </span>
                  {inspect ? (
                    <a href={inspect} className="inline-flex min-h-11 items-center rounded-[12px] border border-[#232839] bg-[#12151F]/80 px-3 text-sm font-semibold text-[#EEF0F7]">
                      {t("item.inspect")}
                    </a>
                  ) : (
                    <span title={t("item.noInspect")}>
                      <button type="button" disabled className="inline-flex min-h-11 cursor-not-allowed items-center rounded-[12px] border border-[#232839] bg-[#12151F]/80 px-3 text-sm font-semibold text-[#9AA1B5]">
                        {t("item.inspect")}
                      </button>
                    </span>
                  )}
                </div>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={skin.img} alt={`${skin.type} | ${skin.title}`} referrerPolicy="no-referrer" className="pointer-events-none h-full max-h-[420px] w-full object-contain px-8 pb-8 pt-2" />
              </div>

              <div className="flex flex-col px-6 py-8 md:px-10">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#9AA1B5]">{skin.type}</p>
                <h1 className="mt-2 font-display text-4xl font-bold leading-tight">{skin.title}</h1>
                <p className="mt-3 text-sm" style={{ color: RARITY_COLOR[skin.rarity] }}>
                  {EXTERIOR_LABELS[skin.exterior]} • {t(`rarity.${skin.rarity}`)}
                </p>
                <p className="mt-6 font-display text-4xl font-bold text-brand">{formatPrice(skin.price)}</p>
                {skin.discount !== 0 && (
                  <p className={cn("mt-2 inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-bold", skin.discount > 0 ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>
                    {skin.discount > 0 ? `-${skin.discount}%` : `+${Math.abs(skin.discount)}%`} {t("card.vsMarket")}
                  </p>
                )}
                {reference != null && (
                  <p className="mt-3 text-sm text-[#9AA1B5]">{t("card.marketPrice")} {formatPrice(reference)}</p>
                )}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {mine ? (
                    <>
                      <button type="button" disabled className="inline-flex min-h-11 cursor-not-allowed items-center rounded-[14px] border border-[#232839] px-5 text-sm font-semibold text-[#9AA1B5]">
                        {t("sell.yourListing")}
                      </button>
                      <button type="button" onClick={openPrice} className="inline-flex min-h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-bold text-[#0B0D14]">
                        {t("listings.editPrice")}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => addToCart(skin)} className="inline-flex min-h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-bold text-[#0B0D14]">
                        {t("card.addToCart")}
                      </button>
                      <button type="button" onClick={() => setOffering(skin)} className="inline-flex min-h-11 items-center rounded-[14px] border border-[#232839] px-5 text-sm font-semibold text-[#EEF0F7]">
                        {t("offer.makeOffer")}
                      </button>
                    </>
                  )}
                </div>

                <dl className="mt-8 grid grid-cols-[8rem_1fr] gap-y-3 text-sm">
                  <dt className="text-[#9AA1B5]">{t("item.rarity")}</dt>
                  <dd className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: RARITY_COLOR[skin.rarity] }} />
                    {t(`rarity.${skin.rarity}`)}
                  </dd>
                  {skin.patternSeed != null && (
                    <>
                      <dt className="text-[#9AA1B5]">{t("item.pattern")}</dt>
                      <dd>{skin.patternSeed}</dd>
                    </>
                  )}
                  <dt className="text-[#9AA1B5]">{t("item.seller")}</dt>
                  <dd className="truncate">{skin.sellerName || "—"}</dd>
                  <dt className="text-[#9AA1B5]">{t("item.delivery")}</dt>
                  <dd>{t("item.deliveryWindow")}</dd>
                </dl>
              </div>
            </section>

            <section className="mt-6">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {WEAR_BANDS.map((band) => {
                  const active = band.key === skin.exterior
                  const amount = wearPrices[band.key]
                  return (
                    <div key={band.key} className={cn("rounded-[14px] border bg-[#12151F] px-3 py-3", active ? "border-brand" : "border-[#232839]")}>
                      <p className="text-xs font-bold text-[#9AA1B5]">{band.key}</p>
                      <p className="mt-1 truncate text-sm font-semibold">{amount != null ? formatPrice(amount) : "—"}</p>
                    </div>
                  )
                })}
              </div>
              <ul className="mt-4 flex flex-col gap-2">
                {rows.map((row) => (
                  <li key={row.listingId}>
                    <div
                      role="link"
                      tabIndex={0}
                      onClick={() => row.listingId && router.push(`/item/${row.listingId}`)}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" || !row.listingId) return
                        event.preventDefault()
                        router.push(`/item/${row.listingId}`)
                      }}
                      className="flex cursor-pointer flex-wrap items-center gap-3 rounded-[16px] border border-[#232839] bg-[#12151F] px-3 py-3 outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={row.img} alt="" referrerPolicy="no-referrer" className="h-12 w-16 shrink-0 object-contain" />
                      <span className="text-sm font-semibold">{row.exterior}</span>
                      <div className="min-w-[9rem] flex-1">
                        {row.hasFloat !== false && <FloatWearMarker float={row.float} showValue valueLabel={t("card.float")} />}
                        <p className="mt-1 truncate text-xs text-[#9AA1B5]">{row.sellerName}</p>
                      </div>
                      <span className="text-sm font-bold text-brand">{formatPrice(row.price)}</span>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          addToCart(row)
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                        className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-3 text-sm font-bold text-[#0B0D14]"
                      >
                        {t("card.addToCart")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </main>
      <OfferDialog skin={offering} onClose={() => setOffering(null)} />
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="rounded-[14px] border border-[#232839] bg-[#12151F] text-[#EEF0F7] shadow-[0_16px_40px_rgba(0,0,0,0.45)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("listings.editPrice")}</DialogTitle>
            <DialogDescription className="text-[#9AA1B5]">{skin ? `${skin.type} | ${skin.title}` : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label className="text-[#9AA1B5]">{t("sell.price")}</Label>
            <Input type="number" min={0.01} step={0.01} value={priceDraft} onChange={(event) => setPriceDraft(event.target.value)} className="border-[#232839] bg-[#0B0D14] text-[#EEF0F7]" />
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11 border-[#232839]" onClick={() => setEditing(false)}>{t("order.cancel")}</Button>
            <Button disabled={saving} className="min-h-11 bg-brand font-bold text-[#0B0D14] hover:bg-brand" onClick={() => void savePrice()}>{t("listings.editPrice")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <SiteFooter />
    </div>
  )
}
