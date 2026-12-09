"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { getMarketFloorPriceTry } from "@/lib/cs2-api"
import { CATEGORIES, WEAPONS_BY_CATEGORY, formatPrice, type CategoryKey } from "@/lib/skins"
import { WEAPON_COVERS } from "@/lib/weapon-covers"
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
  onChange: (next: { category: CategoryKey | null; weapon: string | null }) => void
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
            onChange({ category: openKey, weapon: null })
            setOpenKey(null)
          }}
          onWeapon={(next) => {
            onChange({ category: openKey, weapon: next })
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
}: {
  categoryKey: CategoryKey
  label: string
  selectedWeapon: string | null
  onAll: () => void
  onWeapon: (weapon: string) => void
}) {
  const { t } = useI18n()
  const { priceRevision } = useMarket()
  const scrollerRef = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const weapons = [...WEAPONS_BY_CATEGORY[categoryKey]].sort((a, b) => a.localeCompare(b, "en"))
  const cards = weapons.filter((name) => WEAPON_COVERS[name])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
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
  }, [categoryKey])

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
          data-weapon-types
          className="flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-3 [scrollbar-width:none] md:px-[4%] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={onAll}
            className={typeChipClass(selectedWeapon == null)}
          >
            {t("nav.all")}
          </button>
          {weapons.map((name) => (
            <button
              key={name}
              type="button"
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
          className="flex gap-3 overflow-x-auto px-4 py-4 [scrollbar-width:none] md:px-[4%] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={onAll}
            className="group relative h-[188px] w-[148px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#141820] text-left"
          >
            <span className="absolute left-3 top-3 text-sm font-semibold text-white">{t("nav.all")}</span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={CATEGORY_ICON[categoryKey]}
              alt=""
              className="absolute inset-x-4 top-10 h-[92px] w-[calc(100%-2rem)] object-contain opacity-80 transition-transform duration-200 group-hover:scale-105"
            />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8">
              <span className="block text-sm font-semibold text-white">{label}</span>
              <span className="block text-xs text-white/60">{t("nav.viewAll")}</span>
            </span>
          </button>
          {cards.map((name) => {
            const cover = WEAPON_COVERS[name]
            const hash = `${name} | ${cover.skin}`
            const floor = priceRevision >= 0 ? getMarketFloorPriceTry(hash) : null
            const selected = selectedWeapon === name
            return (
              <button
                key={name}
                type="button"
                onClick={() => onWeapon(name)}
                className={cn(
                  "group relative h-[188px] w-[168px] shrink-0 overflow-hidden rounded-xl border bg-[#12161e] text-left",
                  selected ? "border-[#3ddc84]" : "border-white/10",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cover.image}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-x-2 top-2 h-[118px] w-[calc(100%-1rem)] object-contain transition-transform duration-200 group-hover:scale-105"
                />
                <span
                  className="absolute inset-x-0 bottom-0 px-3 pb-3 pt-10"
                  style={{ background: `linear-gradient(to top, ${cover.color}99 0%, ${cover.color}22 42%, transparent 100%)` }}
                >
                  <span className="block truncate text-sm font-semibold text-white">{name}</span>
                  <span className="block truncate text-xs text-white/85">{cover.skin}</span>
                  {floor != null && (
                    <span className="block truncate text-[11px] text-white/65">
                      {t("nav.fromPrice", { price: formatPrice(floor) })}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
        {canPrev && (
          <>
            <span className="pointer-events-none absolute left-0 top-0 h-full w-16 bg-gradient-to-r from-[#0c1018] to-transparent" />
            <button
              type="button"
              aria-label={t("nav.prev")}
              onClick={() => scrollBy(-1)}
              className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </>
        )}
        {canNext && (
          <>
            <span className="pointer-events-none absolute right-0 top-0 h-full w-16 bg-gradient-to-l from-[#0c1018] to-transparent" />
            <button
              type="button"
              aria-label={t("nav.next")}
              onClick={() => scrollBy(1)}
              className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </div>
  )
}
