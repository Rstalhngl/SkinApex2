"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { LifeBuoy, Lock, Package, Pencil, RefreshCw } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { LiveTicker } from "@/components/live-ticker"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { useCurrency } from "@/lib/currency"
import { fetchOwnInventory } from "@/lib/inventory-client"
import type { InventoryItem } from "@/lib/inventory-types"
import { createListingWithError, cancelListing, getActiveListings, subscribeListings, syncListings, updateListingPrice, type Listing } from "@/lib/listings"
import { listingErrorMessage, nextListingPriceDraft } from "@/lib/listing-errors"
import { getMarketReferencePriceTry } from "@/lib/cs2-api"
import { formatPrice } from "@/lib/skins"
import { startSteamLogin } from "@/lib/steam-login"
import { netAfterCommission, PLATFORM_COMMISSION } from "@/lib/money"
import { formatTryAmount } from "@/lib/display-fx"
import { SUPPORT_EMAIL } from "@/lib/support-contact"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { matchesSearch, scoreSearch } from "@/lib/search"
import { toast } from "sonner"

const STEAM_IMG_BASE = "https://community.akamai.steamstatic.com/economy/image/"

function itemImage(iconUrl: string | undefined): string {
  if (!iconUrl) return "/placeholder.svg"
  if (iconUrl.startsWith("http")) return iconUrl
  return `${STEAM_IMG_BASE}${iconUrl}`
}

function skinTitle(name: string, type: string): string {
  const clean = name.replace(/^StatTrak™\s*/i, "").replace(/^Souvenir\s*/i, "").replace(/^★\s*/, "")
  const parts = clean.split(" | ")
  if (parts.length > 1) return parts.slice(1).join(" | ").replace(/\s*\([^)]*\)\s*$/, "").trim()
  if (type && clean.toLowerCase().startsWith(type.toLowerCase())) {
    const rest = clean.slice(type.length).replace(/^\s*\|\s*/, "").trim()
    if (rest) return rest
  }
  return clean.replace(/\s*\([^)]*\)\s*$/, "").trim() || clean
}

type InventorySort = "price-desc" | "price-asc" | "name"

export function SellPage() {
  const { t } = useI18n()
  useCurrency()
  const router = useRouter()
  const { steamProfile, isLoggedIn, openProfileCompletion } = useMarket()
  const [items, setItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [listingItem, setListingItem] = useState<InventoryItem | null>(null)
  const [listings, setListings] = useState<Listing[]>([])
  const [editing, setEditing] = useState<Listing | null>(null)
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<InventorySort>("price-desc")

  const loadInventory = async (force = false) => {
    const steamId = steamProfile?.steamId
    if (!steamId) return
    setLoading(true)
    setError(null)
    try {
      const data = await fetchOwnInventory(steamId, force)
      if (data.items.length > 0) {
        setItems(data.items)
        setError(null)
        if (data.listingsClosed > 0) toast.info(t("listings.closedPrivate", { count: data.listingsClosed }))
      } else if (data.error) {
        setError(data.error)
        setItems([])
        if (data.error === "steam_busy" || data.error === "rate_limited") {
          toast.info(t("inventory.steamBusy"))
        }
      } else {
        setItems(data.items)
      }
    } catch {
      setError("error")
      setItems([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!steamProfile?.steamId) return
    void loadInventory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steamProfile?.steamId])

  useEffect(() => {
    if (window.location.hash !== "#active-listings") return
    document.getElementById("active-listings")?.scrollIntoView({ behavior: "smooth" })
  }, [])

  useEffect(() => {
    const mine = () => getActiveListings().filter((listing) => listing.sellerId === steamProfile?.steamId)
    setListings(mine())
    void syncListings()
    return subscribeListings(() => setListings(mine()))
  }, [steamProfile?.steamId])

  const visibleItems = useMemo(() => {
    const q = query.trim()
    const list = items.filter((item) => {
      if (!q) return true
      return matchesSearch(q, item.name, item.type, item.marketHashName)
    })
    const priceOf = (item: InventoryItem) =>
      (item.marketHashName ? getMarketReferencePriceTry(item.marketHashName) : null) ?? -1
    list.sort((a, b) => {
      if (sort === "name") return skinTitle(a.name, a.type).localeCompare(skinTitle(b.name, b.type))
      const diff = priceOf(a) - priceOf(b)
      return sort === "price-asc" ? diff : -diff
    })
    if (q) {
      list.sort((a, b) => scoreSearch(q, b.name, b.type, b.marketHashName) - scoreSearch(q, a.name, a.type, a.marketHashName))
    }
    return list
  }, [items, query, sort])

  const visibleListings = useMemo(() => {
    const q = query.trim()
    const list = listings.filter((listing) => {
      if (!q) return true
      return matchesSearch(q, listing.name, listing.type, listing.marketHashName, listing.stattrak ? "StatTrak" : "", listing.souvenir ? "Souvenir" : "")
    })
    list.sort((a, b) => {
      if (sort === "name") return skinTitle(a.name, a.type).localeCompare(skinTitle(b.name, b.type))
      return sort === "price-asc" ? a.priceTry - b.priceTry : b.priceTry - a.priceTry
    })
    if (q) {
      list.sort((a, b) =>
        scoreSearch(q, b.name, b.type, b.marketHashName, b.stattrak ? "StatTrak" : "") -
        scoreSearch(q, a.name, a.type, a.marketHashName, a.stattrak ? "StatTrak" : ""),
      )
    }
    return list
  }, [listings, query, sort])

  const confirmList = async (priceTry: number) => {
    if (!listingItem) return false
    const result = await createListingWithError(listingItem, priceTry)
    if (result.error === "listing_banned") {
      toast.error(t("listings.banned"))
      return false
    }
    if (result.error === "profile_incomplete") {
      openProfileCompletion()
      return false
    }
    if (!result.listing) {
      toast.error(listingErrorMessage(result.error, t, { retryAfterSeconds: result.retryAfterSeconds }).title)
      return false
    }
    toast.success(result.depositRequired ? t("listings.depositRequired") : t("listings.listedSuccess"))
    setListingItem(null)
    return true
  }

  const unpublish = async (listing: Listing) => {
    const ok = await cancelListing(listing.id)
    if (ok) toast.success(t("sell.unpublished"))
    else toast.error(t("sell.unpublishFailed"))
  }

  const savePrice = async (listing: Listing, priceTry: number) => {
    const updated = await updateListingPrice(listing.id, priceTry)
    if (!updated) {
      toast.error(t("listings.priceUpdateFailed"))
      return false
    }
    toast.success(t("listings.priceUpdated"))
    setEditing(null)
    return true
  }

  return (
    <div className="min-h-screen bg-[#0B0D14] pb-16 text-[#EEF0F7]">
      <div className="relative z-10">
        <LiveTicker />
        <div className="sticky top-0 z-50">
          <SiteHeader
            onResetFilters={() => router.push("/")}
            onShowMyListings={() => document.getElementById("active-listings")?.scrollIntoView({ behavior: "smooth" })}
          />
        </div>
        <main className="mx-auto flex w-full max-w-[1296px] flex-col gap-10 px-6 py-8">
          <section>
            <div className="mb-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h1 className="font-display text-2xl font-bold">{t("sell.inventoryTitle")}</h1>
                {isLoggedIn && (
                  <button
                    type="button"
                    onClick={() => void loadInventory(true)}
                    disabled={loading}
                    className="inline-flex min-h-11 items-center gap-2 rounded-[12px] border border-[#232839] px-4 text-sm text-[#B4BAD0]"
                  >
                    <RefreshCw className={loading ? "h-4 w-4 animate-spin" : "h-4 w-4"} />
                    {t("sell.refreshInventory")}
                  </button>
                )}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("sell.search")}
                  aria-label={t("sell.search")}
                  className="h-11 min-w-0 flex-1 rounded-[12px] border border-[#232839] bg-[#12151F] px-3 text-sm text-[#EEF0F7] outline-none placeholder:text-[#9AA1B5]"
                />
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as InventorySort)}
                  aria-label={t("filter.sortBy")}
                  className="h-11 rounded-[12px] border border-brand/40 bg-[#12151F] px-3 text-sm font-semibold text-brand"
                >
                  <option value="price-desc">{t("sell.sortPriceHigh")}</option>
                  <option value="price-asc">{t("sell.sortPriceLow")}</option>
                  <option value="name">{t("sell.sortName")}</option>
                </select>
              </div>
            </div>
            {!isLoggedIn ? (
              <div className="flex flex-col items-center gap-4 rounded-[20px] border border-[#232839] bg-[#12151F] px-6 py-16 text-center">
                <Package className="h-10 w-10 text-[#9AA1B5]" />
                <p className="max-w-md text-sm text-[#9AA1B5]">{t("empty.ctaLogin")}</p>
                <button type="button" onClick={startSteamLogin} className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]">
                  {t("header.loginSteam")}
                </button>
              </div>
            ) : loading ? (
              <p className="text-sm text-[#9AA1B5]">{t("inventory.loading")}</p>
            ) : error ? (
              <div className="rounded-[20px] border border-[#232839] bg-[#12151F] px-6 py-12 text-center">
                <Lock className="mx-auto mb-3 h-8 w-8 text-[#9AA1B5]" />
                <p className="text-sm text-[#9AA1B5]">
                  {error === "private" ? t("inventory.private") : error === "timeout" ? t("inventory.timeout") : t("inventory.error")}
                </p>
              </div>
            ) : items.length === 0 ? (
              <p className="text-sm text-[#9AA1B5]">{t("inventory.empty")}</p>
            ) : visibleItems.length === 0 ? (
              <p className="text-sm text-[#9AA1B5]">{t("empty.title")}</p>
            ) : (
              <div className="flex flex-col gap-8">
                {visibleItems.some((item) => item.tradable) && (
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
                    {visibleItems.filter((item) => item.tradable).map((item) => (
                      <InventorySellCard key={item.assetId} item={item} onList={() => setListingItem(item)} />
                    ))}
                  </div>
                )}
                {visibleItems.some((item) => !item.tradable) && (
                  <div>
                    <h2 className="mb-4 font-display text-lg font-bold">{t("sell.notTradableNow")}</h2>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 opacity-70">
                      {visibleItems.filter((item) => !item.tradable).map((item) => (
                        <InventorySellCard key={item.assetId} item={item} onList={() => setListingItem(item)} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section id="active-listings">
            <h2 className="mb-4 font-display text-2xl font-bold">{t("sell.activeTitle")}</h2>
            {!isLoggedIn || listings.length === 0 ? (
              <p className="text-sm text-[#9AA1B5]">{t("listings.empty")}</p>
            ) : visibleListings.length === 0 ? (
              <p className="text-sm text-[#9AA1B5]">{t("empty.title")}</p>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
                {visibleListings.map((listing) => (
                  <article key={listing.id} className="flex flex-col rounded-[20px] border border-[#232839] bg-[#12151F] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA1B5]">{listing.exterior}</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={listing.img || "/placeholder.svg"} alt="" className="mx-auto my-2 h-24 w-full object-contain" />
                    <p className="truncate font-display text-base font-bold">{skinTitle(listing.name, listing.type)}</p>
                    <p className="mt-2 text-sm font-bold text-brand">{formatPrice(listing.priceTry)}</p>
                    <div className="mt-4 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing(listing)}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[12px] border border-[#232839] text-sm font-semibold"
                      >
                        <Pencil className="h-4 w-4" />
                        {t("listings.editPrice")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void unpublish(listing)}
                        className="inline-flex min-h-11 items-center justify-center rounded-[12px] border border-[#232839] text-sm font-semibold text-[#9AA1B5]"
                      >
                        {t("sell.unpublish")}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>
        <a
          href={`mailto:${SUPPORT_EMAIL}`}
          className="fixed bottom-3 left-3 z-30 flex items-center gap-1.5 text-[11px] text-[#9AA1B5]"
        >
          <LifeBuoy className="h-3.5 w-3.5" />
          {t("support.text")}
        </a>
        <SiteFooter />
      </div>
      <ListDialog item={listingItem} onClose={() => setListingItem(null)} onConfirm={confirmList} />
      <PriceDialog listing={editing} onClose={() => setEditing(null)} onSave={savePrice} />
    </div>
  )
}

function InventorySellCard({ item, onList }: { item: InventoryItem; onList: () => void }) {
  const { t } = useI18n()
  const price = item.marketHashName ? getMarketReferencePriceTry(item.marketHashName) : null
  const name = item.name.replace("StatTrak™ ", "").replace("Souvenir ", "")
  return (
    <article className="flex flex-col rounded-[20px] border border-[#232839] bg-[#12151F] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA1B5]">{item.exterior || "—"}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={itemImage(item.img)} alt="" className="mx-auto my-2 h-24 w-full object-contain" />
      <p className="truncate font-display text-base font-bold">{skinTitle(name, item.type)}</p>
      {price != null && (
        <div className="mt-2">
          <p className="text-[13px] text-[#B4BAD0]">{t("card.marketPrice")}</p>
          <p className="text-sm font-bold text-brand">{formatPrice(price)}</p>
        </div>
      )}
      <button
        type="button"
        disabled={!item.tradable}
        onClick={onList}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-[12px] bg-brand px-3 text-sm font-bold text-[#0B0D14] disabled:cursor-not-allowed disabled:bg-[#232839] disabled:text-[#9AA1B5]"
      >
        {item.tradable ? t("sell.listForSale") : t("inventory.locked")}
      </button>
    </article>
  )
}

function ListDialog({
  item,
  onClose,
  onConfirm,
}: {
  item: InventoryItem | null
  onClose: () => void
  onConfirm: (priceTry: number) => Promise<boolean>
}) {
  const { t } = useI18n()
  const refPrice = useMemo(
    () => (item?.marketHashName ? getMarketReferencePriceTry(item.marketHashName) : null),
    [item],
  )
  const [price, setPrice] = useState("")
  const [saving, setSaving] = useState(false)
  const priceAsset = useRef<string | null>(null)

  useEffect(() => {
    const next = nextListingPriceDraft(item?.assetId ?? null, priceAsset.current, refPrice)
    priceAsset.current = next.assetId
    if (next.price != null) setPrice(next.price)
  }, [item, refPrice])

  const priceNum = parseFloat(price) || 0
  const net = netAfterCommission(priceNum, PLATFORM_COMMISSION)

  return (
    <Dialog open={item !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="border-[#232839] bg-[#12151F] text-[#EEF0F7] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("sell.title")}</DialogTitle>
          <DialogDescription className="text-[#9AA1B5]">{item?.name}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label className="text-[#9AA1B5]">{t("sell.price")}</Label>
          <Input type="number" min={0.01} step={0.01} value={price} onChange={(event) => setPrice(event.target.value)} className="border-[#232839] bg-[#0B0D14]" />
          {priceNum > 0 && (
            <p className="text-xs text-[#9AA1B5]">
              {t("sell.netProceeds")} {formatTryAmount(net, "TRY")}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" className="min-h-11 border-[#232839]" onClick={onClose}>{t("order.cancel")}</Button>
          <Button
            disabled={priceNum <= 0 || saving}
            className="min-h-11 bg-brand font-bold text-[#0B0D14] hover:bg-brand"
            onClick={() => {
              setSaving(true)
              void onConfirm(priceNum).finally(() => setSaving(false))
            }}
          >
            {t("sell.listForSale")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PriceDialog({
  listing,
  onClose,
  onSave,
}: {
  listing: Listing | null
  onClose: () => void
  onSave: (listing: Listing, priceTry: number) => Promise<boolean>
}) {
  const { t } = useI18n()
  const [price, setPrice] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setPrice(listing ? String(listing.priceTry) : "")
  }, [listing])

  const priceNum = Math.round((parseFloat(price) || 0) * 100) / 100

  return (
    <Dialog open={listing !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="border-[#232839] bg-[#12151F] text-[#EEF0F7] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("listings.editPrice")}</DialogTitle>
          <DialogDescription className="text-[#9AA1B5]">{listing?.name}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label className="text-[#9AA1B5]">{t("sell.price")}</Label>
          <Input type="number" min={0.01} step={0.01} value={price} onChange={(event) => setPrice(event.target.value)} className="border-[#232839] bg-[#0B0D14]" />
        </div>
        <DialogFooter>
          <Button variant="outline" className="min-h-11 border-[#232839]" onClick={onClose}>{t("order.cancel")}</Button>
          <Button
            disabled={!listing || priceNum <= 0 || saving}
            className="min-h-11 bg-brand font-bold text-[#0B0D14] hover:bg-brand"
            onClick={() => {
              if (!listing) return
              setSaving(true)
              void onSave(listing, priceNum).finally(() => setSaving(false))
            }}
          >
            {t("listings.editPrice")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
