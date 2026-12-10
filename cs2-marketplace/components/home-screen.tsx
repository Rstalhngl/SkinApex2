"use client"

import { useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Clock, KeyRound, Plus, Shield, Tag } from "lucide-react"
import { useI18n } from "@/lib/i18n"
import { PLATFORM_COMMISSION } from "@/lib/money"
import { formatPrice, type Skin } from "@/lib/skins"
import { cn } from "@/lib/utils"

const SLIDES = [
  { title: "home.heroTitle", body: "home.heroBody" },
  { title: "home.slideFeeTitle", body: "home.statFeeHint" },
  { title: "home.sellCardTitle", body: "home.sellCardBody" },
  { title: "home.deliverTitle", body: "home.deliverBody" },
] as const

const CARD = "flex min-h-[280px] w-[220px] shrink-0 flex-col rounded-[20px] border border-[#232839] bg-[#12151F] p-4"

export function HomeScreen({
  listings,
  loading = false,
  onBrowse,
  onOpenListing,
  onSell,
}: {
  listings: Skin[]
  loading?: boolean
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
    <div className="mx-auto flex w-full max-w-[1296px] flex-col gap-6 px-6 py-6 text-[#EEF0F7]">
      <section
        className="grid items-center overflow-hidden rounded-[28px] border border-[#232839] md:grid-cols-[1.05fr_0.95fr]"
        style={{ background: "linear-gradient(115deg, #1B1546 0%, #10132B 52%, #0B0D14 100%)" }}
      >
        <div className="flex flex-col justify-center px-6 py-10 md:px-12 md:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{t("home.kicker")}</p>
          <h1 className="mt-4 max-w-lg whitespace-pre-line font-display text-4xl font-bold leading-[1.05] tracking-tight text-[#EEF0F7] md:text-6xl">
            {t(current.title, { fee })}
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-[#9AA1B5]">{t(current.body, { fee })}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onBrowse}
              className="inline-flex min-h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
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
            <button type="button" aria-label={t("nav.prev")} onClick={() => step(-1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#232839] hover:text-[#EEF0F7]">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1 px-1">
              {SLIDES.map((item, index) => (
                <button
                  key={item.title}
                  type="button"
                  aria-label={`${index + 1}`}
                  aria-current={index === slide}
                  onClick={() => setSlide(index)}
                  className="inline-flex h-11 w-7 items-center justify-center"
                >
                  <span className={cn("h-1.5 rounded-full", index === slide ? "w-6 bg-brand" : "w-4 bg-[#2E3552]")} />
                </button>
              ))}
            </div>
            <button type="button" aria-label={t("nav.next")} onClick={() => step(1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#232839] hover:text-[#EEF0F7]">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <HeroArt />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Info value={fee} label={t("home.statFeeHint")} icon={<Tag className="h-5 w-5" />} />
        <Info value={t("home.statDelivery")} label={t("home.statDeliveryHint")} icon={<Clock className="h-5 w-5" />} />
        <Info value={t("home.statLogin")} label={t("home.statLoginHint")} icon={<KeyRound className="h-5 w-5" />} />
        <Info value={t("home.statRefund")} label={t("home.statRefundHint")} icon={<Shield className="h-5 w-5" />} />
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
        {loading ? null : featured.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-[20px] border border-dashed border-[#3A4158] bg-[#12151F] px-6 py-10">
            <p className="text-sm text-[#9AA1B5]">{t("home.sellHint")}</p>
            <button
              type="button"
              onClick={onSell}
              className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
            >
              {t("home.sell")}
            </button>
          </div>
        ) : (
        <div ref={rowRef} className="flex items-stretch gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {featured.map((skin) => (
            <article key={skin.listingId ?? skin.id} className={CARD}>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA1B5]">{skin.exterior}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={skin.img} alt="" className="mx-auto my-2 h-24 w-full object-contain" />
              <p className="truncate text-xs text-[#9AA1B5]">{skin.type}</p>
              <p className="truncate font-display text-base font-bold text-[#EEF0F7]">{skin.title}</p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-brand">{formatPrice(skin.price)}</p>
                <button
                  type="button"
                  onClick={() => onOpenListing(skin)}
                  className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-4 text-sm font-bold text-[#0B0D14]"
                >
                  {t("home.buy")}
                </button>
              </div>
            </article>
          ))}
          {featured.length < 4 && (
            <button
              type="button"
              onClick={onSell}
              className="flex min-h-[280px] w-[220px] shrink-0 flex-col items-center justify-center gap-3 self-stretch rounded-[20px] border border-dashed border-[#3A4158] bg-[#12151F] px-5 py-8 text-center"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#232839] text-brand">
                <Plus className="h-5 w-5" />
              </span>
              <span className="font-display text-base font-bold text-[#EEF0F7]">{t("home.sell")}</span>
              <span className="text-sm leading-5 text-[#9AA1B5]">{t("home.sellHint")}</span>
            </button>
          )}
        </div>
        )}
      </section>
    </div>
  )
}

function Info({ value, label, icon }: { value: string; label: string; icon: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-[20px] border border-[#232839] bg-[#12151F] px-5 py-5">
      <div>
        <p className="font-display text-2xl font-bold text-[#EEF0F7]">{value}</p>
        <p className="mt-2 max-w-[12rem] text-sm leading-5 text-[#9AA1B5]">{label}</p>
      </div>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[#1A1F33] text-brand">
        {icon}
      </span>
    </div>
  )
}

function star(cx: number, cy: number, r: number) {
  const inner = r * 0.28
  return `${cx},${cy - r} ${cx + inner},${cy - inner} ${cx + r},${cy} ${cx + inner},${cy + inner} ${cx},${cy + r} ${cx - inner},${cy + inner} ${cx - r},${cy} ${cx - inner},${cy - inner}`
}

function HeroArt() {
  return (
    <div className="flex items-center justify-center px-4 py-8" aria-hidden="true">
      <svg viewBox="0 0 560 420" className="h-auto w-full max-w-[480px]">
        <polygon points={star(86, 78, 8)} fill="#EEF0F7" opacity="0.85" />
        <polygon points={star(470, 188, 7)} fill="#EEF0F7" opacity="0.7" />
        <polygon points={star(280, 28, 11)} fill="var(--accent)" />
        <circle cx="150" cy="150" r="2" fill="#9AA1B5" />
        <circle cx="430" cy="96" r="2" fill="#9AA1B5" />
        <circle cx="500" cy="250" r="1.6" fill="var(--accent)" />

        <polygon points="280,52 92,348 468,348" fill="none" stroke="#7C6CFF" strokeWidth="2" />
        <polygon points="280,104 138,322 422,322" fill="none" stroke="#A599FF" strokeWidth="1.6" opacity="0.85" />
        <polygon points="280,176 198,304 362,304" fill="#0E1020" stroke="var(--accent)" strokeWidth="7" strokeLinejoin="round" />
        <polygon points="280,204 226,292 334,292" fill="var(--accent)" />

        <g transform="translate(28,86) rotate(-14)">
          <rect width="150" height="108" rx="18" fill="#14182A" stroke="#4C6FFF" strokeWidth="2.5" />
          <rect x="57" y="28" width="36" height="36" rx="4" fill="#3D6BFF" transform="rotate(45 75 46)" />
          <rect x="48" y="80" width="42" height="4" rx="2" fill="#2E3552" />
        </g>
        <g transform="translate(378,46) rotate(12)">
          <rect width="142" height="102" rx="18" fill="#1A1428" stroke="#D946EF" strokeWidth="2.5" />
          <rect x="53" y="24" width="34" height="34" rx="4" fill="#E879F9" transform="rotate(45 70 41)" />
          <rect x="46" y="74" width="40" height="4" rx="2" fill="#2E3552" />
        </g>
        <g transform="translate(336,228) rotate(8)">
          <rect width="154" height="108" rx="18" fill="#17140E" stroke="#E2B15A" strokeWidth="2.5" />
          <rect x="59" y="28" width="36" height="36" rx="4" fill="#F0C14A" transform="rotate(45 77 46)" />
          <rect x="50" y="80" width="44" height="4" rx="2" fill="#3A3424" />
        </g>

        <g transform="translate(118,292)">
          <circle r="22" fill="#E2B15A" />
          <circle r="14" fill="none" stroke="#8A6420" strokeWidth="2" />
          <circle r="3.5" fill="#8A6420" />
        </g>
        <g transform="translate(164,328)">
          <circle r="13" fill="#E2B15A" />
          <circle r="8" fill="none" stroke="#8A6420" strokeWidth="1.6" />
        </g>
      </svg>
    </div>
  )
}
