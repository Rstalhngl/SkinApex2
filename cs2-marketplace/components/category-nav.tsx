"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { useCurrency } from "@/lib/currency"
import { formatCompactPrice, formatTryAmount } from "@/lib/display-fx"
import { CATEGORIES, WEAPONS_BY_CATEGORY, type CategoryKey } from "@/lib/skins"
import { WEAPON_COVERS } from "@/lib/weapon-covers"
import {
  compareSkinPrice,
  loadWeaponCatalog,
  phaseRank,
  skinLabel,
  skinQuotePrice,
  type WeaponCatalogEntry,
} from "@/lib/weapon-catalog"
import { skinMarketNames } from "@/lib/skin-order"
import { getMarketFloorPriceTry } from "@/lib/cs2-api"
import { getActiveListings, subscribeListings, syncListings } from "@/lib/listings"
import type { Listing } from "@/lib/listing-types"
import { cn } from "@/lib/utils"

const NAV_CATEGORIES: CategoryKey[] = [
  "knife",
  "glove",
  "pistol",
  "rifle",
  "smg",
  "heavy",
  "agent",
  "sticker",
  "music",
]

const CATEGORY_ICON = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.icon])) as Record<CategoryKey, string>

function shortWeaponName(name: string): string {
  return name.replace(/ Knife$/, "").replace(/ Gloves$/, "")
}

const SILHOUETTE = "object-contain opacity-30 [filter:brightness(0)_invert(1)]"
const ROW_TILE_H = "h-[196px]"

const WEAR_SUFFIX = /\s*\((factory new|minimal wear|field-tested|well-worn|battle-scarred)\)\s*$/i

function finishKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/★/g, "")
    .replace(/stattrak™/g, "")
    .replace(/souvenir/g, "")
    .replace(WEAR_SUFFIX, "")
    .replace(/\s+/g, " ")
    .trim()
}

type FloorHit = { price: number; id: string }

function cheapestListingByFinish(listings: Listing[]): Map<string, FloorHit> {
  const floors = new Map<string, FloorHit>()
  for (const listing of listings) {
    const keys = new Set<string>()
    if (listing.marketHashName) keys.add(finishKey(listing.marketHashName))
    if (listing.name) keys.add(finishKey(listing.name))
    if (listing.type && listing.name) keys.add(finishKey(`${listing.type} | ${listing.name}`))
    for (const key of keys) {
      if (!key) continue
      const current = floors.get(key)
      if (current == null || listing.priceTry < current.price) floors.set(key, { price: listing.priceTry, id: listing.id })
    }
  }
  return floors
}

function listedFromHit(weapon: string, skin: { pattern: string; phase?: string }, floors: Map<string, FloorHit>): FloorHit | null {
  const matches = skinMarketNames(weapon, skin)
    .map((name) => floors.get(finishKey(name)))
    .filter((hit): hit is FloorHit => hit != null)
  return matches.reduce<FloorHit | null>((best, hit) => (!best || hit.price < best.price ? hit : best), null)
}

type MenuCatalogItem = {
  group: string
  name: string
  image: string
  color: string
  market: string
}

const MENU_TYPE: Partial<Record<CategoryKey, string>> = {
  agent: "Agent",
  sticker: "Sticker",
  music: "Music Kit",
}

let menuCatalogPromise: Promise<Partial<Record<CategoryKey, MenuCatalogItem[]>>> | null = null

function loadMenuCatalog(): Promise<Partial<Record<CategoryKey, MenuCatalogItem[]>>> {
  if (!menuCatalogPromise) {
    menuCatalogPromise = fetch("/menu-catalog.json").then((res) => {
      if (!res.ok) throw new Error("menu catalog")
      return res.json() as Promise<Partial<Record<CategoryKey, MenuCatalogItem[]>>>
    })
  }
  return menuCatalogPromise
}

function typeChipClass(selected: boolean): string {
  return cn(
    "shrink-0 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
    selected
      ? "border-brand/70 bg-brand/10 text-brand"
      : "border-white/10 bg-[#161b24] text-white/75 hover:border-white/30 hover:bg-[#1c2330] hover:text-white",
  )
}

export function CategoryNav({
  category,
  weapon,
  onChange,
}: {
  category: CategoryKey | null
  weapon: string | null
  onChange: (next: { category: CategoryKey | null; weapon: string | null; query?: string }) => void
}) {
  const { t } = useI18n()
  const [openKey, setOpenKey] = useState<CategoryKey | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const rowRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })

  useEffect(() => {
    const el = rowRef.current
    if (!el) return
    const update = () => {
      setEdges({
        left: el.scrollLeft > 8,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 8,
      })
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!openKey) return
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenKey(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenKey(null)
    }
    document.addEventListener("mousedown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [openKey])

  return (
    <div ref={rootRef} className="relative">
      <nav
        aria-label={t("nav.categories")}
        data-category-nav
        className="relative overflow-hidden border-b border-[#232839] bg-[#0B0D14]"
      >
        <div className="relative mx-auto w-full max-w-[1520px]">
        {edges.left && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#0B0D14] to-transparent" />
        )}
        {edges.right && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#0B0D14] to-transparent" />
        )}
        <div ref={rowRef} className="flex w-full min-w-0 items-center gap-1 overflow-x-auto px-3 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {NAV_CATEGORIES.map((key) => {
          const active = category === key || openKey === key
          const label = t(`category.${key}`)
          return (
            <button
              key={key}
              type="button"
              aria-expanded={openKey === key}
              onClick={() => setOpenKey((current) => (current === key ? null : key))}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-1 rounded-[12px] px-3 text-sm font-medium transition-colors",
                active
                  ? "text-brand"
                  : "text-[#9AA1B5] hover:text-[#EEF0F7]",
              )}
            >
              {label}
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", openKey === key && "rotate-180")} />
            </button>
          )
        })}
        </div>
        </div>
      </nav>
      {openKey && (
        <WeaponPanel
          categoryKey={openKey}
          label={t(`category.${openKey}`)}
          selectedWeapon={category === openKey ? weapon : null}
          onAll={() => {
            onChange({ category: openKey, weapon: null, query: "" })
          }}
          onWeapon={(next) => {
            onChange({ category: openKey, weapon: next, query: "" })
          }}
          onSkin={(weaponName, name) => {
            onChange({ category: openKey, weapon: weaponName, query: name })
            setOpenKey(null)
          }}
          onClose={() => setOpenKey(null)}
          onBrowseAll={() => {
            onChange({ category: openKey, weapon: null, query: "" })
            setOpenKey(null)
          }}
        />
      )}
    </div>
  )
}

function WeaponPanel({
  categoryKey,
  label,
  selectedWeapon,
  onAll,
  onWeapon,
  onSkin,
  onBrowseAll,
  onClose,
}: {
  categoryKey: CategoryKey
  label: string
  selectedWeapon: string | null
  onAll: () => void
  onWeapon: (weapon: string) => void
  onSkin: (weapon: string, skin: string) => void
  onBrowseAll: () => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const router = useRouter()
  useCurrency()
  const { priceRevision } = useMarket()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const typesRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [catalog, setCatalog] = useState<Record<string, WeaponCatalogEntry> | null>(null)
  const [listings, setListings] = useState<Listing[]>(() => getActiveListings())
  const [menuItems, setMenuItems] = useState<MenuCatalogItem[] | null>(null)
  const [menuGroup, setMenuGroup] = useState<string | null>(null)
  const specialType = MENU_TYPE[categoryKey] ?? null

  useEffect(() => {
    void syncListings()
    return subscribeListings(() => setListings([...getActiveListings()]))
  }, [])

  useEffect(() => {
    setMenuGroup(null)
    if (!specialType) return
    setMenuItems(null)
    let live = true
    loadMenuCatalog()
      .then((data) => {
        if (live) setMenuItems(data[categoryKey] ?? [])
      })
      .catch(() => {
        if (live) setMenuItems([])
      })
    return () => {
      live = false
    }
  }, [categoryKey, specialType])

  const weapons = useMemo(
    () => [...WEAPONS_BY_CATEGORY[categoryKey]].sort((a, b) => a.localeCompare(b, "en")),
    [categoryKey],
  )
  const groups = useMemo(() => {
    if (!menuItems) return []
    const seen = new Set<string>()
    const names: string[] = []
    for (const item of menuItems) {
      if (!item.group || seen.has(item.group)) continue
      seen.add(item.group)
      names.push(item.group)
    }
    return names
  }, [menuItems])
  const chips = specialType ? (groups.length > 1 ? groups : []) : weapons
  const showTypeRow = specialType != null || chips.length > 0
  const narrowed = specialType ? menuGroup : selectedWeapon
  const weaponEntry = selectedWeapon ? catalog?.[selectedWeapon] : undefined

  useEffect(() => {
    let live = true
    loadWeaponCatalog()
      .then((data) => {
        if (live) setCatalog(data)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const listingFloors = useMemo(() => cheapestListingByFinish(listings), [listings])

  const rows = useMemo(() => {
    if (specialType) {
      const source = (menuItems ?? []).filter((item) => !menuGroup || item.group === menuGroup)
      const list = source.map((item) => {
        const hit = listingFloors.get(finishKey(item.market)) ?? null
        return {
          weapon: item.group,
          skin: { pattern: item.name, image: item.image, color: item.color },
          price: priceRevision >= 0 ? getMarketFloorPriceTry(item.market) : null,
          listedFrom: hit?.price ?? null,
          listingId: hit?.id ?? null,
        }
      })
      list.sort(
        (a, b) =>
          compareSkinPrice(a.price, b.price) ||
          a.skin.pattern.localeCompare(b.skin.pattern),
      )
      return list
    }
    const names = selectedWeapon ? [selectedWeapon] : weapons
    const list = names.flatMap((weapon) => {
      const entry = catalog?.[weapon]
      if (!entry) return []
      return entry.skins.map((skin) => {
        const hit = listedFromHit(weapon, skin, listingFloors)
        return {
          weapon,
          skin,
          price: priceRevision >= 0 ? skinQuotePrice(weapon, skin) : null,
          listedFrom: hit?.price ?? null,
          listingId: hit?.id ?? null,
        }
      })
    })
    list.sort(
      (a, b) =>
        compareSkinPrice(a.price, b.price) ||
        phaseRank(b.skin.phase) - phaseRank(a.skin.phase) ||
        a.weapon.localeCompare(b.weapon) ||
        skinLabel(a.skin).localeCompare(skinLabel(b.skin)),
    )
    return list
  }, [catalog, listingFloors, menuGroup, menuItems, priceRevision, selectedWeapon, specialType, weapons])

  const silhouette =
    (selectedWeapon && (weaponEntry?.base || weaponEntry?.skins[0]?.image || WEAPON_COVERS[selectedWeapon]?.image)) ||
    CATEGORY_ICON[categoryKey]
  const viewTitle = !specialType && narrowed ? shortWeaponName(narrowed) : label

  useEffect(() => {
    const row = typesRef.current
    if (!row) return
    const chip = row.querySelector<HTMLElement>("[data-type-selected]")
    if (!chip) return
    const left = chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2
    row.scrollTo({ left: Math.max(0, left), behavior: "smooth" })
  }, [selectedWeapon, categoryKey])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    el.scrollTo({ left: 0 })
    const update = () => {
      setCanPrev(el.scrollLeft > 8)
      setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8)
    }
    update()
    el.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => {
      el.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [categoryKey, menuGroup, narrowed, rows.length])

  const scrollBy = (direction: number) => {
    scrollerRef.current?.scrollBy({ left: direction * 340, behavior: "smooth" })
  }

  return (
    <div
      data-weapon-panel
      className="absolute left-0 right-0 top-full z-40 border-b border-border bg-[#0c1018] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
    >
      {specialType && menuItems == null ? (
        <div className="min-h-[246px]" aria-hidden />
      ) : specialType && menuItems?.length === 0 ? (
        <div className="flex min-h-[180px] flex-col items-start justify-center gap-3 px-6 py-8 md:px-[4%]">
          <p className="text-sm text-white/70">{t("nav.noItems")}</p>
          <button
            type="button"
            onClick={onBrowseAll}
            className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
          >
            {t("nav.browseAll")}
          </button>
        </div>
      ) : (
      <>
      {showTypeRow && (
        <div
          ref={typesRef}
          data-weapon-types
          className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-3 [scrollbar-width:none] md:px-[4%] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            data-type-selected={narrowed == null ? "true" : undefined}
            onClick={() => {
              if (specialType) setMenuGroup(null)
              onAll()
            }}
            className={typeChipClass(narrowed == null)}
          >
            {t("nav.all")}
          </button>
          {chips.map((name) => (
            <button
              key={name}
              type="button"
              data-type-selected={narrowed === name ? "true" : undefined}
              onClick={() => {
                if (specialType) setMenuGroup(name)
                else onWeapon(name)
              }}
              className={typeChipClass(narrowed === name)}
            >
              {shortWeaponName(name)}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        <div
          ref={scrollerRef}
          className="flex items-stretch gap-4 overflow-x-auto py-4 pl-4 pr-24 [scrollbar-width:none] md:pl-[4%] md:pr-28 [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            data-view-all
            onClick={() => {
              if (specialType || !selectedWeapon) onAll()
              else onWeapon(selectedWeapon)
            }}
            className={cn("relative w-[156px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#141820] text-left", ROW_TILE_H)}
          >
            <span className="absolute left-3 top-3 z-10">
              <span className="block text-sm font-semibold text-white">{viewTitle}</span>
              <span className="block text-xs text-white/60">{t("nav.viewAll")}</span>
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={silhouette}
              alt=""
              referrerPolicy="no-referrer"
              className={cn("absolute inset-x-4 bottom-3 top-14 h-auto w-[calc(100%-2rem)]", SILHOUETTE)}
            />
          </button>
          {rows.map(({ weapon, skin, price, listedFrom, listingId }) => {
            const name = skinLabel(skin)
            return (
              <button
                key={`${weapon}-${name}`}
                type="button"
                data-finish-card
                title={categoryKey === "agent" || categoryKey === "sticker" ? name : `${weapon} | ${name}`}
                onClick={() => {
                  if (listingId) {
                    onClose()
                    router.push(`/item/${listingId}`)
                    return
                  }
                  onSkin(specialType ?? weapon, name)
                }}
                className={cn("group relative w-[176px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#12161e] text-left", ROW_TILE_H)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={skin.image}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="absolute inset-x-2 top-2 h-[108px] w-[calc(100%-1rem)] object-contain transition-transform duration-200 group-hover:scale-105"
                />
                <span
                  className="absolute inset-x-0 bottom-0 px-3 pb-3 pt-8"
                  style={{ background: `linear-gradient(to top, ${skin.color}99 0%, ${skin.color}22 42%, transparent 100%)` }}
                >
                  {chips.length > 0 && !narrowed && (
                    <span className={cn(
                      "block truncate text-[10px] font-medium uppercase tracking-wide text-white/60",
                      (categoryKey === "agent" || categoryKey === "sticker") && "mb-1",
                    )}>
                      {shortWeaponName(weapon)}
                    </span>
                  )}
                  <span className={cn(
                    "line-clamp-2 text-sm font-semibold leading-5 text-white",
                    (categoryKey === "agent" || categoryKey === "sticker") && "block w-full break-words",
                  )}>{name}</span>
                  {listedFrom != null ? (
                    <span className="mt-0.5 block truncate text-[13px] font-semibold text-brand">
                      {t("nav.fromPrice", { price: formatTryAmount(listedFrom) })}
                    </span>
                  ) : price != null ? (
                    <span className="mt-0.5 block truncate text-[13px] font-semibold text-[#B4BAD0]">
                      {t("nav.refPrice", { price: formatCompactPrice(price) })}
                    </span>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
        {canPrev && (
          <>
            <span className="pointer-events-none absolute left-0 top-0 z-[1] h-full w-36 bg-[linear-gradient(to_right,#0c1018_0%,#0c1018_62%,transparent_100%)]" />
            <button
              type="button"
              aria-label={t("nav.prev")}
              onClick={() => scrollBy(-1)}
              className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0c1018] text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        )}
        {canNext && (
          <>
            <span className="pointer-events-none absolute right-0 top-0 z-[1] h-full w-36 bg-[linear-gradient(to_left,#0c1018_0%,#0c1018_62%,transparent_100%)]" />
            <button
              type="button"
              aria-label={t("nav.next")}
              onClick={() => scrollBy(1)}
              className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#0c1018] text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
      </>
      )}
    </div>
  )
}
