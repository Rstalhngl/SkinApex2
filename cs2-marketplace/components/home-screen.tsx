"use client"

import { useRef, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useI18n } from "@/lib/i18n"
import { PLATFORM_COMMISSION } from "@/lib/money"
import { formatPrice, type Skin } from "@/lib/skins"
import { WEAPON_COVERS } from "@/lib/weapon-covers"

const SPOTLIGHT = ["M4A4", "AK-47", "AWP", "Butterfly Knife", "USP-S", "Karambit", "Glock-18"] as const

const SLIDES = [
  { title: "home.heroTitle", body: "home.heroBody" },
  { title: "home.sellCardTitle", body: "home.sellCardBody" },
  { title: "home.deliverTitle", body: "home.deliverBody" },
] as const

export function HomeScreen({
  listings,
  onBrowse,
  onOpenListing,
  onSell,
}: {
  listings: Skin[]
  onBrowse: () => void
  onOpenListing: (skin: Skin) => void
  onSell: () => void
}) {
  const { t } = useI18n()
  const [slide, setSlide] = useState(0)
  const rowRef = useRef<HTMLDivElement>(null)
  const fee = `${Math.round(PLATFORM_COMMISSION * 100)}%`
  const featured = [...listings].sort((a, b) => b.price - a.price).slice(0, 10)
  const current = SLIDES[slide]
  const step = (direction: number) => setSlide((value) => (value + direction + SLIDES.length) % SLIDES.length)

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 text-[#EEF0F7] md:px-8">
      <section className="grid overflow-hidden rounded-[28px] border border-[#232839] bg-[#12151F] md:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col justify-center px-6 py-10 md:px-12 md:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#C6F432]">{t("home.kicker")}</p>
          <h1 className="mt-4 max-w-lg font-display text-4xl font-bold leading-[1.05] tracking-tight text-[#EEF0F7] md:text-6xl">
            {t(current.title)}
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#9AA1B5]">{t(current.body)}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onBrowse}
              className="inline-flex min-h-11 items-center rounded-[14px] bg-[#C6F432] px-5 text-sm font-bold text-[#0B0D14]"
            >
              {t("home.browse")}
            </button>
            <button
              type="button"
              onClick={onSell}
              className="inline-flex min-h-11 items-center rounded-[14px] border border-[#232839] bg-transparent px-5 text-sm font-semibold text-[#EEF0F7]"
            >
              {t("home.sell")}
            </button>
          </div>
          <div className="mt-10 flex items-center gap-2 text-[#9AA1B5]">
            <button type="button" aria-label={t("nav.prev")} onClick={() => step(-1)} className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] hover:text-[#EEF0F7]">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" aria-label={t("nav.next")} onClick={() => step(1)} className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] hover:text-[#EEF0F7]">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <AbstractArt />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info value={fee} label={t("home.statFeeHint")} />
        <Info value={t("home.statDelivery")} label={t("home.statDeliveryHint")} />
        <Info value={t("home.statLogin")} label={t("home.statLoginHint")} />
        <Info value={t("home.statRefund")} label={t("home.statRefundHint")} />
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <button type="button" onClick={onBrowse} className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-bold text-[#EEF0F7]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#8B7CFF]/20 text-xs text-[#8B7CFF]">CS</span>
            {t("home.marketTitle")}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label={t("nav.prev")}
              onClick={() => rowRef.current?.scrollBy({ left: -480, behavior: "smooth" })}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] text-[#EEF0F7]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={t("nav.next")}
              onClick={() => rowRef.current?.scrollBy({ left: 480, behavior: "smooth" })}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] text-[#EEF0F7]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div ref={rowRef} className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {featured.length > 0
            ? featured.map((skin) => (
                <article key={skin.listingId ?? skin.id} className="flex w-[220px] shrink-0 flex-col rounded-[20px] border border-[#232839] bg-[#12151F] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA1B5]">{skin.exterior}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={skin.img} alt="" className="mx-auto my-2 h-24 w-full object-contain" />
                  <p className="truncate text-xs text-[#9AA1B5]">{skin.type}</p>
                  <p className="truncate font-display text-base font-bold text-[#EEF0F7]">{skin.title}</p>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#C6F432]">{formatPrice(skin.price)}</p>
                    <button
                      type="button"
                      onClick={() => onOpenListing(skin)}
                      className="inline-flex min-h-11 items-center rounded-[12px] bg-[#C6F432] px-4 text-sm font-bold text-[#0B0D14]"
                    >
                      {t("home.buy")}
                    </button>
                  </div>
                </article>
              ))
            : SPOTLIGHT.map((weapon) => {
                const cover = WEAPON_COVERS[weapon]
                return (
                  <article key={weapon} className="flex w-[220px] shrink-0 flex-col rounded-[20px] border border-[#232839] bg-[#12151F] p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA1B5]">FN</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover.image} alt="" referrerPolicy="no-referrer" className="mx-auto my-2 h-24 w-full object-contain" />
                    <p className="truncate text-xs text-[#9AA1B5]">{weapon}</p>
                    <p className="truncate font-display text-base font-bold text-[#EEF0F7]">{cover.skin}</p>
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={onBrowse}
                        className="inline-flex min-h-11 items-center rounded-[12px] bg-[#C6F432] px-4 text-sm font-bold text-[#0B0D14]"
                      >
                        {t("home.buy")}
                      </button>
                    </div>
                  </article>
                )
              })}
        </div>
      </section>
    </div>
  )
}

function Info({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[20px] border border-[#232839] bg-[#12151F] px-5 py-5">
      <p className="font-display text-2xl font-bold text-[#EEF0F7]">{value}</p>
      <p className="mt-2 max-w-[16rem] text-sm leading-5 text-[#9AA1B5]">{label}</p>
    </div>
  )
}

function AbstractArt() {
  return (
    <div className="relative min-h-[280px] overflow-hidden bg-[#0B0D14]" aria-hidden="true">
      <div className="absolute -right-16 top-8 h-72 w-72 rounded-full bg-[#8B7CFF]/30 blur-3xl" />
      <div className="absolute bottom-0 left-10 h-48 w-48 rounded-full bg-[#C6F432]/20 blur-3xl" />
      <svg viewBox="0 0 640 480" className="absolute inset-0 h-full w-full">
        <rect x="70" y="70" width="220" height="280" rx="36" fill="#12151F" stroke="#232839" />
        <rect x="300" y="120" width="250" height="220" rx="36" fill="#16182A" stroke="#8B7CFF" strokeOpacity="0.7" />
        <path d="M120 250c40-90 110-120 170-40" fill="none" stroke="#C6F432" strokeWidth="14" strokeLinecap="round" />
        <circle cx="390" cy="210" r="46" fill="#8B7CFF" />
        <circle cx="455" cy="250" r="22" fill="#C6F432" />
        <path d="M150 330h120" stroke="#9AA1B5" strokeWidth="8" strokeLinecap="round" />
        <path d="M150 300h80" stroke="#232839" strokeWidth="8" strokeLinecap="round" />
      </svg>
    </div>
  )
}
