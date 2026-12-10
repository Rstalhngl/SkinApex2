"use client"

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Clock, KeyRound, Plus, Shield, Tag } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { PLATFORM_COMMISSION } from "@/lib/money"
import { DELIVERY_HOURS } from "@/lib/sale-types"
import { startSteamLogin } from "@/lib/steam-login"
import { formatPrice, type Rarity, type Skin } from "@/lib/skins"
import { skinLabel, skinQuotePrice, loadWeaponCatalog, type WeaponCatalogEntry } from "@/lib/weapon-catalog"
import { cn } from "@/lib/utils"

const SLIDE_MS = 6000

const HERO_SLIDES = [
  { kicker: "home.kicker", title: "home.heroTitle", body: "home.heroBody", primary: "browse", secondary: "sell" },
  { kicker: "home.slideFeeKicker", title: "home.slideFeeHero", body: "home.slideFeeHeroBody", primary: "sell", secondary: "browse" },
  { kicker: "home.slideSafeKicker", title: "home.slideSafeHero", body: "home.slideSafeHeroBody", primary: "browse", secondary: null },
  { kicker: "home.slideLoginKicker", title: "home.slideLoginHero", body: "home.slideLoginHeroBody", primary: "login", secondary: "browse" },
] as const

type HeroAction = "browse" | "sell" | "login"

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
  const { isLoggedIn, priceRevision } = useMarket()
  const [slide, setSlide] = useState(0)
  const [token, setToken] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const fee = `${Math.round(PLATFORM_COMMISSION * 100)}%`
  const hours = String(DELIVERY_HOURS)
  const featured = [...listings].sort((a, b) => b.price - a.price).slice(0, 10)
  const current = HERO_SLIDES[slide]
  const paused = hovering || focused
  const go = (next: number) => {
    setSlide((next + HERO_SLIDES.length) % HERO_SLIDES.length)
    setToken((value) => value + 1)
  }
  const primary: HeroAction = current.primary === "login" && isLoggedIn ? "browse" : current.primary
  const secondary: HeroAction | null = current.secondary === primary ? null : current.secondary

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-[1296px] flex-col gap-6 px-6 py-6 text-[#EEF0F7]">
      <section
        ref={heroRef}
        className="grid items-center overflow-hidden rounded-[28px] border border-[#232839] md:min-h-[572px] md:grid-cols-[1.05fr_0.95fr]"
        style={{ background: "linear-gradient(115deg, #1B1546 0%, #10132B 52%, #0B0D14 100%)" }}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false)
        }}
      >
        <div className="flex flex-col justify-center px-6 py-10 md:px-12 md:py-14">
          <div key={slide} className={cn(!reduced && "hero-fade")}>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{t(current.kicker)}</p>
            <h1 className="mt-4 max-w-lg whitespace-pre-line font-display text-4xl font-bold leading-[1.05] tracking-tight text-[#EEF0F7] md:text-6xl">
              {t(current.title, { fee, hours })}
            </h1>
            <p className="mt-5 max-w-md text-base leading-7 text-[#9AA1B5]">{t(current.body, { fee, hours })}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <HeroButton action={primary} filled onBrowse={onBrowse} onSell={onSell} />
              {secondary && <HeroButton action={secondary} onBrowse={onBrowse} onSell={onSell} />}
            </div>
          </div>
          <div className="mt-10 flex items-center gap-2 text-[#9AA1B5]">
            <button type="button" aria-label={t("nav.prev")} onClick={() => go(slide - 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#232839] hover:text-[#EEF0F7]">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1 px-1">
              {HERO_SLIDES.map((item, index) => (
                <button
                  key={item.kicker}
                  type="button"
                  aria-label={t("home.slideN", { n: index + 1 })}
                  aria-current={index === slide ? "true" : undefined}
                  onClick={() => go(index)}
                  className="inline-flex h-11 w-7 items-center justify-center"
                >
                  <span className={cn("relative h-1.5 overflow-hidden rounded-full bg-[#2E3552]", index === slide ? "w-6" : "w-4")}>
                    {index === slide && (
                      <span
                        key={`${token}-${slide}`}
                        className={cn("absolute inset-y-0 left-0 bg-brand", !reduced && "hero-bar")}
                        style={reduced ? { width: "100%" } : { animationPlayState: paused ? "paused" : "running" }}
                        onAnimationEnd={() => {
                          if (reduced || hovering || focused) return
                          setSlide((value) => (value + 1) % HERO_SLIDES.length)
                        }}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>
            <button type="button" aria-label={t("nav.next")} onClick={() => go(slide + 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#232839] hover:text-[#EEF0F7]">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <HeroArt slide={slide} listings={listings} reduced={reduced} priceRevision={priceRevision} />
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

function HeroButton({
  action,
  filled = false,
  onBrowse,
  onSell,
}: {
  action: HeroAction
  filled?: boolean
  onBrowse: () => void
  onSell: () => void
}) {
  const { t } = useI18n()
  const className = filled
    ? "inline-flex min-h-11 items-center rounded-[14px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
    : "inline-flex min-h-11 items-center rounded-[14px] border border-[#232839] bg-transparent px-5 text-sm font-semibold text-[#EEF0F7]"
  if (action === "login") {
    return (
      <button type="button" onClick={startSteamLogin} className={className}>
        {t("home.signInSteam")}
      </button>
    )
  }
  return (
    <button type="button" onClick={action === "sell" ? onSell : onBrowse} className={className}>
      {action === "sell" ? t("home.sell") : t("home.browse")}
    </button>
  )
}

function star(cx: number, cy: number, r: number) {
  const inner = r * 0.28
  return `${cx},${cy - r} ${cx + inner},${cy - inner} ${cx + r},${cy} ${cx + inner},${cy + inner} ${cx},${cy + r} ${cx - inner},${cy + inner} ${cx - r},${cy} ${cx - inner},${cy - inner}`
}

type ArtCard = { name: string; image: string; price: number | null }

const FRAME = {
  milspec: { left: "5%", top: "20.48%", width: "26.79%", height: "25.71%", rotate: -14, fill: "#14182A", stroke: "#4C6FFF", gem: "#3D6BFF", dash: "#2E3552", delay: "0s" },
  classified: { left: "67.5%", top: "10.95%", width: "25.36%", height: "24.29%", rotate: 12, fill: "#1A1428", stroke: "#D946EF", gem: "#E879F9", dash: "#2E3552", delay: "1.4s" },
  gold: { left: "60%", top: "54.29%", width: "27.5%", height: "25.71%", rotate: 8, fill: "#17140E", stroke: "#E2B15A", gem: "#F0C14A", dash: "#3A3424", delay: "2.6s" },
} as const

function HeroArt({
  slide,
  listings,
  reduced,
  priceRevision,
}: {
  slide: number
  listings: Skin[]
  reduced: boolean
  priceRevision: number
}) {
  const [catalog, setCatalog] = useState<Record<string, WeaponCatalogEntry> | null>(null)
  useEffect(() => {
    let live = true
    loadWeaponCatalog().then((data) => { if (live) setCatalog(data) }).catch(() => {})
    return () => { live = false }
  }, [])

  const cards = useMemo(() => pickHeroCards(listings, catalog, priceRevision), [listings, catalog, priceRevision])
  const shown = {
    milspec: cards.milspec[slide % Math.max(cards.milspec.length, 1)] ?? null,
    classified: cards.classified[slide % Math.max(cards.classified.length, 1)] ?? null,
    gold: cards.gold[slide % Math.max(cards.gold.length, 1)] ?? null,
  }

  return (
    <div className="flex items-center justify-center px-4 py-8" aria-hidden="true">
      <style>{`
        @keyframes hero-fade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        @keyframes hero-bar { from { width: 0; } to { width: 100%; } }
        .hero-fade { animation: hero-fade 300ms ease; }
        .hero-bar { width: 0; animation: hero-bar 6s linear forwards; }
        @keyframes hero-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @media (prefers-reduced-motion: reduce) {
          .hero-fade, .hero-bar, .hero-bob { animation: none !important; }
        }
      `}</style>
      <div className="relative aspect-[560/420] w-full max-w-[480px]">
        <svg viewBox="0 0 560 420" className="absolute inset-0 h-full w-full">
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
        <ArtFrame skin={cards.milspec.length ? shown.milspec : null} frame={FRAME.milspec} reduced={reduced} slide={slide} />
        <ArtFrame skin={cards.classified.length ? shown.classified : null} frame={FRAME.classified} reduced={reduced} slide={slide} />
        <ArtFrame skin={cards.gold.length ? shown.gold : null} frame={FRAME.gold} reduced={reduced} slide={slide} />
      </div>
    </div>
  )
}

function ArtFrame({
  skin,
  frame,
  reduced,
  slide,
}: {
  skin: ArtCard | null
  frame: (typeof FRAME)[keyof typeof FRAME]
  reduced: boolean
  slide: number
}) {
  return (
    <div
      className="absolute"
      style={{
        left: frame.left,
        top: frame.top,
        width: frame.width,
        height: frame.height,
        transform: `rotate(${frame.rotate}deg)`,
        transformOrigin: "top left",
      }}
    >
      <div
        className={cn("h-full", !reduced && "hero-bob")}
        style={reduced ? undefined : { animation: `hero-bob 7s ease-in-out ${frame.delay} infinite` }}
      >
      <div
        className="h-full overflow-hidden rounded-[18px] border-[2.5px]"
        style={{ background: frame.fill, borderColor: frame.stroke }}
      >
      <div key={slide} className={cn("flex h-full flex-col p-1", !reduced && "hero-fade")}>
        {skin ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={skin.image} alt="" referrerPolicy="no-referrer" className="min-h-0 w-full flex-1 object-contain p-1" />
            <p className="truncate px-1 text-[9px] leading-3 text-[#EEF0F7]">{skin.name}</p>
            {skin.price != null && <p className="truncate px-1 text-[9px] font-semibold leading-3 text-[#B4BAD0]">{formatPrice(skin.price)}</p>}
          </>
        ) : (
          <svg viewBox="0 0 150 108" className="h-full w-full">
            <rect x="57" y="28" width="36" height="36" rx="4" fill={frame.gem} transform="rotate(45 75 46)" />
            <rect x="48" y="80" width="42" height="4" rx="2" fill={frame.dash} />
          </svg>
        )}
      </div>
      </div>
      </div>
    </div>
  )
}

function pickHeroCards(listings: Skin[], catalog: Record<string, WeaponCatalogEntry> | null, priceRevision: number) {
  const live = (rarities: Rarity[]): ArtCard[] => listings
    .filter((skin) => rarities.includes(skin.rarity) && skin.img && !skin.img.endsWith("placeholder.svg"))
    .sort((a, b) => b.price - a.price || b.listedAt - a.listedAt)
    .map((skin) => ({ name: `${skin.type} | ${skin.title}`, image: skin.img, price: skin.price }))

  const fromCatalog = (colors: string[]): ArtCard[] => {
    if (!catalog) return []
    const items: ArtCard[] = []
    for (const [weapon, entry] of Object.entries(catalog)) {
      for (const skin of entry.skins) {
        if (!colors.includes(skin.color) || !skin.image) continue
        items.push({
          name: `${weapon} | ${skinLabel(skin)}`,
          image: skin.image,
          price: priceRevision >= 0 ? skinQuotePrice(weapon, skin) : null,
        })
      }
    }
    items.sort((a, b) => (b.price ?? -1) - (a.price ?? -1))
    return items
  }

  const unique = (items: ArtCard[]) => {
    const seen = new Set<string>()
    const out: ArtCard[] = []
    for (const item of items) {
      if (seen.has(item.image)) continue
      seen.add(item.image)
      out.push(item)
      if (out.length >= HERO_SLIDES.length) break
    }
    return out
  }

  return {
    milspec: unique([...live(["milspec"]), ...fromCatalog(["#4b69ff"])]),
    classified: unique([...live(["classified"]), ...fromCatalog(["#d32ce6"])]),
    gold: unique([...live(["contraband", "covert"]), ...fromCatalog(["#e4ae39", "#eb4b4b"])]),
  }
}
