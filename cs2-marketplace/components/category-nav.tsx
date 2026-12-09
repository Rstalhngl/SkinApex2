"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { useCurrency } from "@/lib/currency"
import { formatCompactPrice } from "@/lib/display-fx"
import { CATEGORIES, WEAPONS_BY_CATEGORY, type CategoryKey } from "@/lib/skins"
import { WEAPON_COVERS } from "@/lib/weapon-covers"
import {
  compareSkinPrice,
  loadWeaponCatalog,
  phaseRank,
  skinFloorPrice,
  skinLabel,
  type WeaponCatalogEntry,
} from "@/lib/weapon-catalog"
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

function typeChipClass(selected: boolean): string {
  return cn(
    "shrink-0 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
    selected
      ? "border-[#3ddc84]/70 bg-[#3ddc84]/10 text-[#3ddc84]"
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
        className="flex items-center gap-0.5 overflow-x-auto border-b border-border bg-card/85 px-4 py-1 backdrop-blur-md [scrollbar-width:none] md:px-[4%] [&::-webkit-scrollbar]:hidden"
      >
        <span className="shrink-0 cursor-default rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-emerald-600 dark:hover:text-[#3ddc84]">
          {t("nav.browse")}
        </span>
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
                "flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "text-emerald-600 dark:text-[#3ddc84]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", openKey === key && "rotate-180")} />
            </button>
          )
        })}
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
}: {
  categoryKey: CategoryKey
  label: string
  selectedWeapon: string | null
  onAll: () => void
  onWeapon: (weapon: string) => void
  onSkin: (weapon: string, skin: string) => void
}) {
  const { t } = useI18n()
  useCurrency()
  const { priceRevision } = useMarket()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const typesRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [catalog, setCatalog] = useState<Record<string, WeaponCatalogEntry> | null>(null)

  const weapons = [...WEAPONS_BY_CATEGORY[categoryKey]].sort((a, b) => a.localeCompare(b, "en"))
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

  const skins = useMemo(() => {
    if (!selectedWeapon || !weaponEntry) return []
    return weaponEntry.skins
      .map((skin) => ({ skin, price: priceRevision >= 0 ? skinFloorPrice(selectedWeapon, skin) : null }))
      .sort(
        (a, b) =>
          compareSkinPrice(a.price, b.price) ||
          phaseRank(b.skin.phase) - phaseRank(a.skin.phase) ||
          skinLabel(a.skin).localeCompare(skinLabel(b.skin)),
      )
  }, [selectedWeapon, weaponEntry, priceRevision])

  const silhouette =
    (selectedWeapon && (weaponEntry?.base || weaponEntry?.skins[0]?.image || WEAPON_COVERS[selectedWeapon]?.image)) ||
    CATEGORY_ICON[categoryKey]
  const viewTitle = selectedWeapon ? shortWeaponName(selectedWeapon) : label

  const typeImage = (name: string) =>
    catalog?.[name]?.base || WEAPON_COVERS[name]?.image || CATEGORY_ICON[categoryKey]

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
  }, [categoryKey, selectedWeapon, skins.length])

  const scrollBy = (direction: number) => {
    scrollerRef.current?.scrollBy({ left: direction * 340, behavior: "smooth" })
  }

  return (
    <div
      data-weapon-panel
      className="absolute left-0 right-0 top-full z-40 border-b border-border bg-[#0c1018] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
    >
      {weapons.length > 0 && (
        <div
          ref={typesRef}
          data-weapon-types
          className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-3 [scrollbar-width:none] md:px-[4%] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            data-type-selected={selectedWeapon == null ? "true" : undefined}
            onClick={onAll}
            className={typeChipClass(selectedWeapon == null)}
          >
            {t("nav.all")}
          </button>
          {weapons.map((name) => (
            <button
              key={name}
              type="button"
              data-type-selected={selectedWeapon === name ? "true" : undefined}
              onClick={() => onWeapon(name)}
              className={typeChipClass(selectedWeapon === name)}
            >
              {shortWeaponName(name)}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        <div
          ref={scrollerRef}
          className="flex gap-4 overflow-x-auto py-4 pl-4 pr-24 [scrollbar-width:none] md:pl-[4%] md:pr-28 [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            data-view-all
            onClick={selectedWeapon ? () => onWeapon(selectedWeapon) : onAll}
            className="relative h-[214px] w-[156px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#141820] text-left"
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
          {selectedWeapon
            ? skins.map(({ skin, price }) => {
                const name = skinLabel(skin)
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => onSkin(selectedWeapon, name)}
                    title={name}
                    className="group relative h-[214px] w-[210px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#12161e] text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={skin.image}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="absolute inset-x-3 top-3 h-[108px] w-[calc(100%-1.5rem)] object-contain transition-transform duration-200 group-hover:scale-105"
                    />
                    <span
                      className="absolute inset-x-0 bottom-0 px-3 pb-3 pt-8"
                      style={{ background: `linear-gradient(to top, ${skin.color}99 0%, ${skin.color}22 42%, transparent 100%)` }}
                    >
                      <span className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-white">{name}</span>
                      {price != null && (
                        <span className="mt-1 block text-[11px] leading-4 text-white/70">
                          {t("nav.fromPrice", { price: formatCompactPrice(price) })}
                        </span>
                      )}
                    </span>
                  </button>
                )
              })
            : weapons.map((name) => (
            <button
              key={name}
              type="button"
              data-type-card="silhouette"
              onClick={() => onWeapon(name)}
              className="group relative h-[214px] w-[168px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#141820] text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={typeImage(name)}
                alt=""
                referrerPolicy="no-referrer"
                className={cn(
                  "absolute inset-x-4 bottom-14 top-4 h-auto w-[calc(100%-2rem)] transition-transform duration-200 group-hover:scale-105",
                  SILHOUETTE,
                )}
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0c1018] via-[#0c1018]/80 to-transparent px-3 pb-3 pt-8">
                <span className="line-clamp-2 text-sm font-semibold leading-5 text-white">{shortWeaponName(name)}</span>
              </span>
            </button>
          ))}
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
    </div>
  )
}
