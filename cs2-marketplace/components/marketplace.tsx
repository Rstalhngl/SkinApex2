"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { LifeBuoy, SlidersHorizontal, Tag } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { SiteHeader } from "@/components/site-header"
import { CategoryNav } from "@/components/category-nav"
import { HomeScreen } from "@/components/home-screen"
import { LiveTicker } from "@/components/live-ticker"
import { SiteFooter } from "@/components/site-footer"
import { FilterSidebar, type Filters, FLOAT_FILTER_MAX, FLOAT_FILTER_MIN, PRICE_FILTER_MAX } from "@/components/filter-sidebar"
import { isFloatFilterActive } from "@/lib/float-wear"
import { SkinCard } from "@/components/skin-card"
import { InspectDialog } from "@/components/inspect-dialog"
import { SellDialog } from "@/components/sell-dialog"
import { OfferDialog } from "@/components/offer-dialog"
import { listingToSkin } from "@/lib/listing-to-skin"
import { categoryOf, type CategoryKey, type Skin } from "@/lib/skins"
import { useCurrency } from "@/lib/currency"
import { useI18n } from "@/lib/i18n"
import { getActiveListings, subscribeListings, syncListings, type Listing } from "@/lib/listings"
import { ListingSortControl } from "@/components/listing-sort-control"
import { SearchBarIcon, searchBarIconBoxClass } from "@/components/search-bar-icons"
import { useTypedSearchPlaceholder } from "@/components/search-placeholder"
import { useMarket } from "@/components/market-provider"
import { scoreSearch } from "@/lib/search"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

const DEFAULT_FILTERS: Filters = {
  sort: "all",
  st: false,
  sv: false,
  normal: false,
  exterior: "all",
  category: null,
  weapon: null,
  rarity: null,
  priceMin: 0,
  priceMax: PRICE_FILTER_MAX,
  floatMin: FLOAT_FILTER_MIN,
  floatMax: FLOAT_FILTER_MAX,
}

const PAGE_SIZE = 48
import { SUPPORT_EMAIL } from "@/lib/support-contact"

const CATEGORY_KEYS = new Set<CategoryKey>(["rifle", "smg", "pistol", "heavy", "knife", "glove", "sticker", "music", "agent"])

function readCategory(value: string | null): CategoryKey | null {
  return value && CATEGORY_KEYS.has(value as CategoryKey) ? (value as CategoryKey) : null
}

function EmptyMarketplace({
  onReset,
  hasFilters,
  onListCta,
  isLoggedIn,
}: {
  onReset: () => void
  hasFilters: boolean
  onListCta: () => void
  isLoggedIn: boolean
}) {
  const { t } = useI18n()
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
      <Tag className="h-10 w-10 text-primary/70" />
      {hasFilters ? (
        <>
          <p className="text-sm text-muted-foreground">{t("empty.title")}</p>
          <Button variant="outline" size="sm" onClick={onReset} className="border-border bg-input">
            {t("empty.reset")}
          </Button>
        </>
      ) : (
        <>
          <p className="text-base font-semibold text-foreground">{t("home.welcomeTitle")}</p>
          <p className="max-w-md text-sm text-muted-foreground">{t("home.welcomeBody")}</p>
          <p className="max-w-md text-xs text-muted-foreground">{t("empty.noListingsDesc")}</p>
          <Button
            size="sm"
            className="bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            onClick={onListCta}
          >
            {t(isLoggedIn ? "empty.cta" : "empty.ctaLogin")}
          </Button>
        </>
      )}
    </div>
  )
}

export function Marketplace({ view = "home" }: { view?: "home" | "market" }) {
  const { t } = useI18n()
  useCurrency()
  const router = useRouter()
  const params = useSearchParams()
  const { steamProfile, isLoadingItems, isLoggedIn, priceRevision, addToCart } = useMarket()

  const [listings, setListings] = useState<Listing[]>(() => getActiveListings())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    syncListings().finally(() => {
      if (!active) return
      setListings([...getActiveListings()])
      setLoading(false)
    })
    const unsub = subscribeListings(() => setListings([...getActiveListings()]))
    return () => { active = false; unsub() }
  }, [])

  const [filters, setFilters] = useState<Filters>(() => ({
    ...DEFAULT_FILTERS,
    category: view === "market" ? readCategory(params.get("category")) : null,
    weapon: view === "market" ? params.get("weapon") : null,
  }))
  const [myListingsOnly, setMyListingsOnly] = useState(false)
  const [search, setSearch] = useState(view === "market" ? params.get("q") ?? "" : "")
  const typedSearch = useTypedSearchPlaceholder(search.trim().length === 0)
  const [inspecting, setInspecting] = useState<Skin | null>(null)
  const [selling, setSelling] = useState<Skin | null>(null)
  const [offering, setOffering] = useState<Skin | null>(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const stickyRef = useRef<HTMLDivElement>(null)
  const openedInspect = useRef<string | null>(null)
  const [stickyOffset, setStickyOffset] = useState(104)

  useEffect(() => {
    const node = stickyRef.current
    if (!node) return
    const update = () => setStickyOffset(node.offsetHeight)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const allSkins = useMemo(() => listings.map(listingToSkin), [listings, isLoadingItems, priceRevision])

  const visible = useMemo(() => {
    let list = [...allSkins]

    const q = search.trim()
    const scoreOf = new Map<Skin, number>()
    if (q) {
      list = list.filter((s) => {
        const score = scoreSearch(
          q,
          s.marketHashName,
          s.type,
          s.title,
          s.isST ? "StatTrak" : "",
          s.isSV ? "Souvenir" : "",
          s.phase,
        )
        if (score <= 0) return false
        scoreOf.set(s, score)
        return true
      })
    }

    if (myListingsOnly && steamProfile?.steamId) {
      list = list.filter((s) => s.sellerId === steamProfile.steamId)
    }

    if (filters.category) list = list.filter((s) => categoryOf(s.type) === filters.category)
    if (filters.weapon) list = list.filter((s) => s.type === filters.weapon)
    if (filters.rarity) list = list.filter((s) => s.rarity === filters.rarity)
    if (filters.st || filters.sv || filters.normal) {
      list = list.filter(
        (s) =>
          (filters.st && s.isST) ||
          (filters.sv && s.isSV) ||
          (filters.normal && !s.isST && !s.isSV),
      )
    }
    if (filters.exterior !== "all") list = list.filter((s) => s.exterior === filters.exterior)
    if (filters.priceMin > 0 || filters.priceMax < PRICE_FILTER_MAX) {
      list = list.filter((s) => s.price >= filters.priceMin && s.price <= filters.priceMax)
    }
    if (isFloatFilterActive(filters.floatMin, filters.floatMax)) {
      list = list.filter(
        (s) =>
          s.hasFloat !== false &&
          s.float >= filters.floatMin &&
          s.float <= filters.floatMax,
      )
    }

    switch (filters.sort) {
      case "all": break
      case "popular": list.sort((a, b) => b.popularity - a.popularity); break
      case "newest": list.sort((a, b) => b.listedAt - a.listedAt); break
      case "discount-desc": list.sort((a, b) => b.discount - a.discount); break
      case "price-asc": list.sort((a, b) => a.price - b.price); break
      case "price-desc": list.sort((a, b) => b.price - a.price); break
      case "float-asc": list.sort((a, b) => a.float - b.float); break
      case "float-desc": list.sort((a, b) => b.float - a.float); break
    }

    if (q) list.sort((a, b) => (scoreOf.get(b) ?? 0) - (scoreOf.get(a) ?? 0))

    return list
  }, [allSkins, filters, search, myListingsOnly, steamProfile?.steamId])

  const displayed = visible.slice(0, visibleCount)
  const hasMore = visibleCount < visible.length

  const activeFilters =
    filters.st || filters.sv || filters.normal || filters.exterior !== "all" ||
    !!filters.category || !!filters.weapon || !!filters.rarity ||
    filters.priceMin > 0 || filters.priceMax < PRICE_FILTER_MAX ||
    isFloatFilterActive(filters.floatMin, filters.floatMax) || !!search

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setSearch("")
    setVisibleCount(PAGE_SIZE)
  }

  useEffect(() => {
    if (view !== "market") return
    const id = params.get("inspect")
    if (!id || openedInspect.current === id) return
    const skin = allSkins.find((item) => item.listingId === id || item.id === id)
    if (!skin) return
    openedInspect.current = id
    setInspecting(skin)
  }, [view, params, allSkins])

  return (
    <div className="min-h-screen pb-16">
      <div className="relative z-10">
      <LiveTicker />
      <div ref={stickyRef} className="sticky top-0 z-50">
        <SiteHeader
          onResetFilters={() => {
            resetFilters()
            setMyListingsOnly(false)
            if (view !== "home") router.push("/")
          }}
          search={search}
          onSearch={(value) => { setSearch(value); setVisibleCount(PAGE_SIZE) }}
          onShowMyListings={() => {
            if (!steamProfile?.steamId) {
              toast.error(t("offer.loginRequired"))
              return
            }
            resetFilters()
            setMyListingsOnly(true)
          }}
        />
        <CategoryNav
          category={filters.category}
          weapon={filters.weapon}
          onChange={(next) => {
            if (view === "home") {
              const query = new URLSearchParams()
              if (next.category) query.set("category", next.category)
              if (next.weapon) query.set("weapon", next.weapon)
              if (next.query) query.set("q", next.query)
              const suffix = query.toString()
              router.push(suffix ? `/market?${suffix}` : "/market")
              return
            }
            setFilters((current) => ({ ...current, category: next.category, weapon: next.weapon }))
            if (next.query !== undefined) setSearch(next.query)
            setVisibleCount(PAGE_SIZE)
          }}
        />
      </div>

      {view === "home" ? (
        <HomeScreen
          listings={allSkins}
          loading={loading}
          onBrowse={() => router.push("/market")}
          onOpenListing={(skin) => {
            if (skin.listingId) router.push(`/item/${skin.listingId}`)
          }}
          onBuy={(skin) => addToCart(skin)}
          onSell={() => router.push("/sell")}
        />
      ) : (
      <div className="mx-auto grid w-full max-w-[1520px] gap-6 px-6 py-6 md:grid-cols-[260px_1fr]">
        <aside className="hidden md:block">
          <div
            className="scrollbar-skinapex sticky overflow-y-auto rounded-xl border border-border bg-card p-4"
            style={{ top: stickyOffset + 12, maxHeight: `calc(100vh - ${stickyOffset + 24}px)` }}
          >
            <FilterSidebar
              filters={filters}
              search={search}
              onSearch={(value) => { setSearch(value); setVisibleCount(PAGE_SIZE) }}
              onChange={(f) => { setFilters(f); setVisibleCount(PAGE_SIZE) }}
              onReset={resetFilters}
            />
          </div>
        </aside>

        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <div className={cn(searchBarIconBoxClass, "absolute left-2.5 top-2 z-10 pointer-events-none")}>
                <SearchBarIcon />
              </div>
              {!search && (
                <span className="pointer-events-none absolute left-[3.25rem] right-[10.75rem] top-1/2 z-10 flex -translate-y-1/2 items-center truncate text-base text-muted-foreground md:text-sm">
                  <span className="truncate">{typedSearch}</span>
                  <span className="ml-px inline-block h-[1.05em] w-px shrink-0 animate-pulse bg-muted-foreground/80" aria-hidden />
                </span>
              )}
              <Input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setVisibleCount(PAGE_SIZE) }}
                placeholder=""
                aria-label={t("search.placeholder")}
                className="h-12 border-border bg-card pl-[3.25rem] pr-[10.5rem] text-base text-foreground placeholder:text-muted-foreground"
              />
              <ListingSortControl
                sort={filters.sort}
                onChange={(sort) => {
                  setFilters((f) => ({ ...f, sort }))
                  setVisibleCount(PAGE_SIZE)
                }}
                className="absolute right-2.5 top-2 z-10"
              />
            </div>
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  className="h-12 shrink-0 border-border bg-card md:hidden"
                  aria-label={t("search.openFilters")}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="border-border bg-card"
              >
                <SheetTitle className="sr-only">{t("filter.title")}</SheetTitle>
                <SheetDescription className="sr-only">{t("filter.title")}</SheetDescription>
                <div className="scrollbar-skinapex mt-6 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1">
                  <FilterSidebar
                    filters={filters}
                    search={search}
                    onSearch={(value) => { setSearch(value); setVisibleCount(PAGE_SIZE) }}
                    onChange={(f) => { setFilters(f); setVisibleCount(PAGE_SIZE) }}
                    onReset={resetFilters}
                  />
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {activeFilters && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">
                {t(visible.length === 1 ? "results.count_one" : "results.count", { n: visible.length })}
              </span>
              {filters.exterior !== "all" && (
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-foreground">
                  {filters.exterior}
                </span>
              )}
              {filters.category && (
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-foreground">
                  {t(`category.${filters.category}`)}
                  {filters.weapon ? ` · ${filters.weapon}` : ""}
                </span>
              )}
              {filters.normal && (
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-foreground">{t("filter.normal")}</span>
              )}
              {filters.st && (
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-stattrak">StatTrak</span>
              )}
              {filters.sv && (
                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-souvenir">Souvenir</span>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-7 text-xs text-muted-foreground hover:text-foreground"
              >
                {t("results.clearAll")}
              </Button>
            </div>
          )}

          {myListingsOnly && steamProfile && (
            <p className="text-xs font-semibold text-primary">
              {t("results.myListings", { name: steamProfile.steamName ?? steamProfile.steamId })}
            </p>
          )}

          {!activeFilters && !myListingsOnly && listings.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t(visible.length === 1 ? "results.count_one" : "results.count", { n: visible.length })}
            </p>
          )}

          {loading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5 2xl:grid-cols-5" aria-busy="true" aria-label={t("items.loading")}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-[340px] animate-pulse rounded-xl border border-border bg-card" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <EmptyMarketplace
              onReset={resetFilters}
              hasFilters={activeFilters}
              onListCta={() => router.push("/sell")}
              isLoggedIn={isLoggedIn}
            />
          ) : (
            <>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-5 2xl:grid-cols-5">
                {displayed.map((skin) => (
                  <SkinCard
                    key={skin.listingId ?? skin.id}
                    skin={skin}
                    onInspect={(skin) => {
                      if (skin.listingId) router.push(`/item/${skin.listingId}`)
                    }}
                    onOffer={setOffering}
                  />
                ))}
              </div>
              {visible.length < 8 && (
                <div className="flex flex-col items-start gap-3 pt-2">
                  <p className="text-sm text-[#9AA1B5]">{t("market.moreItems")}</p>
                  <Link
                    href="/sell"
                    className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
                  >
                    {t("market.listYours")}
                  </Link>
                </div>
              )}
              {hasMore && (
                <div className="flex flex-col items-center gap-2 pt-4">
                  <p className="text-xs text-muted-foreground">
                    {t("items.showing", { shown: displayed.length, total: visible.length })}
                  </p>
                  <Button
                    variant="outline"
                    className="border-border bg-card px-8"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  >
                    {t("items.loadMore")}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      )}

      <InspectDialog skin={inspecting} onClose={() => setInspecting(null)} />
      <SellDialog skin={selling} onClose={() => setSelling(null)} />
      <OfferDialog skin={offering} onClose={() => setOffering(null)} />

      <a
        href={`mailto:${SUPPORT_EMAIL}`}
        className="fixed bottom-3 left-3 z-30 flex items-center gap-1.5 text-[11px] text-muted-foreground/60 transition-colors hover:text-muted-foreground"
      >
        <LifeBuoy className="h-3.5 w-3.5" />
        {t("support.text")}
      </a>

      <SiteFooter />
      </div>
    </div>
  )
}
