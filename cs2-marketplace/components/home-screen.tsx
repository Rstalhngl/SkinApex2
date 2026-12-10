"use client"

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Clock, KeyRound, Plus, Shield, Tag } from "lucide-react"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { PLATFORM_COMMISSION } from "@/lib/money"
import { DELIVERY_HOURS } from "@/lib/sale-types"
import { startSteamLogin } from "@/lib/steam-login"
import { FloatWearMarker } from "@/components/float-wear-bar"
import { formatPrice, RARITY_COLOR, type Rarity, type Skin } from "@/lib/skins"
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
  onBuy,
  onSell,
}: {
  listings: Skin[]
  loading?: boolean
  onBrowse: () => void
  onOpenListing: (skin: Skin) => void
  onBuy: (skin: Skin) => void
  onSell: () => void
}) {
  const { t } = useI18n()
  const { isLoggedIn, priceRevision } = useMarket()
  const [slide, setSlide] = useState(0)
  const [from, setFrom] = useState<number | null>(null)
  const [dir, setDir] = useState<1 | -1>(1)
  const [phase, setPhase] = useState<"idle" | "start" | "run">("idle")
  const [token, setToken] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [focused, setFocused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const indexRef = useRef(0)
  const busyRef = useRef(false)
  const queuedRef = useRef<number | null>(null)
  const fee = `${Math.round(PLATFORM_COMMISSION * 100)}%`
  const hours = String(DELIVERY_HOURS)
  const featured = [...listings].sort((a, b) => b.price - a.price).slice(0, 10)
  const paused = hovering || focused
  const moving = from != null && !reduced

  const go = (nextRaw: number) => {
    const next = (nextRaw + HERO_SLIDES.length) % HERO_SLIDES.length
    if (reduced) {
      indexRef.current = next
      busyRef.current = false
      queuedRef.current = null
      setFrom(null)
      setPhase("idle")
      setSlide(next)
      setToken((value) => value + 1)
      return
    }
    if (busyRef.current) {
      queuedRef.current = next
      return
    }
    if (next === indexRef.current) {
      setToken((value) => value + 1)
      return
    }
    busyRef.current = true
    setDir(stepDirection(indexRef.current, next))
    setFrom(indexRef.current)
    indexRef.current = next
    setSlide(next)
    setPhase("start")
    setToken((value) => value + 1)
  }

  const finishMove = () => {
    if (!busyRef.current) return
    const next = queuedRef.current
    queuedRef.current = null
    if (next != null && next !== indexRef.current) {
      setDir(stepDirection(indexRef.current, next))
      setFrom(indexRef.current)
      indexRef.current = next
      setSlide(next)
      setPhase("start")
      setToken((value) => value + 1)
      return
    }
    busyRef.current = false
    setFrom(null)
    setPhase("idle")
    if (next === indexRef.current) setToken((value) => value + 1)
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  useEffect(() => {
    if (reduced) {
      busyRef.current = false
      queuedRef.current = null
      setFrom(null)
      setPhase("idle")
    }
  }, [reduced])

  useEffect(() => {
    if (phase !== "start") return
    let alive = true
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (alive) setPhase("run")
      })
    })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [phase, slide, from])

  return (
    <div className="mx-auto flex w-full max-w-[1296px] flex-col gap-6 px-6 py-6 text-[#EEF0F7]">
      <section
        className="grid items-center overflow-hidden rounded-[28px] border border-[#232839] md:min-h-[572px] md:grid-cols-[1.05fr_0.95fr]"
        style={{ background: "linear-gradient(115deg, #1B1546 0%, #10132B 52%, #0B0D14 100%)" }}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false)
        }}
      >
        <div className="flex min-w-0 flex-col justify-center overflow-hidden px-6 py-10 md:px-12 md:py-14">
          <div className="relative overflow-hidden" style={{ willChange: "transform" }}>
            {moving && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={slideMotion("out", dir, phase, 40)}
                onTransitionEnd={(event) => {
                  if (event.target !== event.currentTarget || event.propertyName !== "transform") return
                  finishMove()
                }}
              >
                <SlideCopy index={from} fee={fee} hours={hours} isLoggedIn={isLoggedIn} onBrowse={onBrowse} onSell={onSell} />
              </div>
            )}
            <div style={moving ? slideMotion("in", dir, phase, 40) : undefined}>
              <SlideCopy index={slide} fee={fee} hours={hours} isLoggedIn={isLoggedIn} onBrowse={onBrowse} onSell={onSell} />
            </div>
          </div>
          <div className="mt-10 flex items-center gap-2 text-[#9AA1B5]">
            <button type="button" aria-label={t("nav.prev")} onClick={() => go((queuedRef.current ?? indexRef.current) - 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#232839] hover:text-[#EEF0F7]">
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
                  <span
                    className={cn("relative h-1.5 overflow-hidden rounded-full", index === slide ? "w-6" : "w-4 bg-[#2E3552]")}
                    style={index === slide ? { background: reduced ? "var(--accent)" : "color-mix(in srgb, var(--accent) 40%, transparent)" } : undefined}
                  >
                    {index === slide && !reduced && (
                      <span
                        key={`${token}-${slide}`}
                        className="hero-bar absolute inset-y-0 left-0"
                        style={{ background: "var(--accent)", animationDuration: `${SLIDE_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
                        onAnimationEnd={() => {
                          if (reduced || hovering || focused) return
                          go(indexRef.current + 1)
                        }}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>
            <button type="button" aria-label={t("nav.next")} onClick={() => go((queuedRef.current ?? indexRef.current) + 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#232839] hover:text-[#EEF0F7]">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <HeroArt
          slide={slide}
          from={moving ? from : null}
          dir={dir}
          phase={phase}
          listings={listings}
          reduced={reduced}
          priceRevision={priceRevision}
        />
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
            <article
              key={skin.listingId ?? skin.id}
              role="link"
              tabIndex={0}
              onClick={() => onOpenListing(skin)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                onOpenListing(skin)
              }}
              className={cn(CARD, "cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-brand")}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9AA1B5]">{skin.exterior}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={skin.img} alt="" className="mx-auto my-2 h-24 w-full object-contain" />
              <p className="truncate text-xs text-[#9AA1B5]">{skin.type}</p>
              <p className="truncate font-display text-base font-bold text-[#EEF0F7]">{skin.title}</p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-brand">{formatPrice(skin.price)}</p>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onBuy(skin)
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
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

const SLIDE_EASE = "cubic-bezier(0.4, 0, 0.2, 1)"

function stepDirection(from: number, to: number): 1 | -1 {
  const total = HERO_SLIDES.length
  if (to === (from + 1) % total) return 1
  if (to === (from - 1 + total) % total) return -1
  return to > from ? 1 : -1
}

function slideMotion(role: "in" | "out", dir: 1 | -1, phase: "idle" | "start" | "run", distance: number): CSSProperties {
  const travel = dir * distance
  const transition = `transform 600ms ${SLIDE_EASE}, opacity 600ms ${SLIDE_EASE}`
  if (phase === "start") {
    return role === "in"
      ? { transform: `translateX(${travel}px)`, opacity: 0, transition: "none" }
      : { transform: "translateX(0)", opacity: 1, transition: "none" }
  }
  return role === "in"
    ? { transform: "translateX(0)", opacity: 1, transition }
    : { transform: `translateX(${-travel}px)`, opacity: 0, transition }
}

function SlideCopy({
  index,
  fee,
  hours,
  isLoggedIn,
  onBrowse,
  onSell,
}: {
  index: number
  fee: string
  hours: string
  isLoggedIn: boolean
  onBrowse: () => void
  onSell: () => void
}) {
  const { t } = useI18n()
  const current = HERO_SLIDES[index]
  const primary: HeroAction = current.primary === "login" && isLoggedIn ? "browse" : current.primary
  const secondary: HeroAction | null = current.secondary === primary ? null : current.secondary
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{t(current.kicker)}</p>
      <h1 className="mt-4 min-h-[4.8rem] max-w-[19rem] whitespace-pre-line font-display text-4xl font-bold leading-[1.05] tracking-tight text-[#EEF0F7] md:min-h-[6.4rem] md:max-w-[30rem] md:text-5xl">
        {t(current.title, { fee, hours })}
      </h1>
      <p className="mt-5 min-h-[5.25rem] max-w-md text-base leading-7 text-[#9AA1B5]">{t(current.body, { fee, hours })}</p>
      <div className="mt-8 flex min-h-11 flex-wrap gap-3">
        <HeroButton action={primary} filled onBrowse={onBrowse} onSell={onSell} />
        {secondary && <HeroButton action={secondary} onBrowse={onBrowse} onSell={onSell} />}
      </div>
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

type ArtCard = {
  name: string
  image: string
  price: number | null
  rarity: Rarity
  float?: number
}

type ArtPools = { milspec: ArtCard[]; classified: ArtCard[]; gold: ArtCard[] }

function HeroArt({
  slide,
  from,
  dir,
  phase,
  listings,
  reduced,
  priceRevision,
}: {
  slide: number
  from: number | null
  dir: 1 | -1
  phase: "idle" | "start" | "run"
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

  const canvas = (index: number) => <HeroStage pools={cards} index={index} reduced={reduced} />

  return (
    <div className="relative min-w-0 self-center overflow-hidden px-4 py-6 md:py-8" aria-hidden="true">
      <style>{`
        @keyframes hero-bar { from { width: 0; } to { width: 100%; } }
        .hero-bar { width: 0; animation-name: hero-bar; animation-timing-function: linear; animation-fill-mode: forwards; }
        @keyframes hero-float {
          0%, 100% { transform: translateY(0) rotate(-8deg); }
          50% { transform: translateY(-6px) rotate(-8deg); }
        }
        .hero-float { animation: hero-float 6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .hero-bar, .hero-float { animation: none !important; }
        }
      `}</style>
      <div className="relative mx-auto aspect-[560/420] w-full max-w-[480px]" style={{ willChange: "transform" }}>
        {from != null && (
          <div className="absolute inset-0" style={slideMotion("out", dir, phase, 80)}>
            {canvas(from)}
          </div>
        )}
        <div className="absolute inset-0" style={from != null ? slideMotion("in", dir, phase, 80) : undefined}>
          {canvas(slide)}
        </div>
      </div>
    </div>
  )
}

function slideCard(pool: ArtCard[], index: number): ArtCard | null {
  if (pool.length === 0) return null
  return pool[index % pool.length] ?? null
}

function HeroStage({ pools, index, reduced }: { pools: ArtPools; index: number; reduced: boolean }) {
  const featured = slideCard(pools.gold, index)
  const lower = slideCard(pools.milspec, index)
  const upper = slideCard(pools.classified, index)
  const main = featured ?? upper ?? lower
  if (!main) return <HeroLogoCard />
  const left = main === lower ? null : lower
  const right = main === upper ? null : upper
  const glow = RARITY_COLOR[main.rarity]

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-[8%] bottom-[7%] h-[32%]"
        style={{
          backgroundImage: "linear-gradient(to right, color-mix(in srgb, var(--foreground) 7%, transparent) 1px, transparent 1px), linear-gradient(to top, color-mix(in srgb, var(--foreground) 7%, transparent) 1px, transparent 1px)",
          backgroundSize: "40px 16px",
          transform: "perspective(180px) rotateX(64deg)",
          transformOrigin: "center bottom",
          maskImage: "radial-gradient(ellipse at center bottom, #000 18%, transparent 74%)",
          WebkitMaskImage: "radial-gradient(ellipse at center bottom, #000 18%, transparent 74%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-[12%] bottom-[14%] h-px"
        style={{ background: "linear-gradient(90deg, transparent, color-mix(in srgb, var(--foreground) 8%, transparent), transparent)" }}
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[46%] aspect-square w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background: `radial-gradient(circle, color-mix(in srgb, ${glow} 45%, transparent) 0%, transparent 68%)`,
          filter: "blur(18px)",
        }}
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[46%] aspect-square w-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full border"
        style={{ borderColor: `color-mix(in srgb, ${glow} 15%, transparent)` }}
      />
      <div className="absolute left-1/2 top-[46%] flex h-[62%] w-[66%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
        <div className={cn("flex h-full w-full items-center justify-center", !reduced && "hero-float")} style={reduced ? { transform: "rotate(-8deg)" } : undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={main.image}
            alt=""
            width={320}
            height={240}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full object-contain"
            style={{ filter: "drop-shadow(0 18px 24px color-mix(in srgb, var(--background) 72%, transparent))" }}
          />
        </div>
      </div>
      {left && <HeroGlassCard skin={left} className="bottom-[6%] left-[3%] hidden md:flex" />}
      {right && <HeroGlassCard skin={right} className="right-[3%] top-[5%] hidden md:flex" />}
    </div>
  )
}

function HeroGlassCard({ skin, className }: { skin: ArtCard; className: string }) {
  const { t } = useI18n()
  const color = RARITY_COLOR[skin.rarity]
  const showFloat = skin.float != null && Number.isFinite(skin.float)
  return (
    <div
      className={cn("absolute h-[40%] w-[34%] flex-col overflow-hidden rounded-2xl p-2", className)}
      style={{
        background: "color-mix(in srgb, var(--card) 55%, transparent)",
        border: `1px solid color-mix(in srgb, ${color} 45%, transparent)`,
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
      }}
    >
      <div className="flex h-12 w-full shrink-0 items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={skin.image}
          alt=""
          width={96}
          height={72}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain"
        />
      </div>
      <p title={skin.name} className="mt-1 h-4 w-full truncate text-center text-[12px] leading-4 text-foreground">
        {skin.name}
      </p>
      <p className="h-4 w-full truncate text-center text-[13px] font-bold leading-4 text-foreground">
        {skin.price != null ? formatPrice(skin.price) : ""}
      </p>
      {showFloat && (
        <FloatWearMarker float={skin.float} showValue valueLabel={t("card.float")} className="mt-auto" />
      )}
    </div>
  )
}

function HeroLogoCard() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div
        className="flex h-28 w-28 items-center justify-center rounded-2xl"
        style={{
          background: "color-mix(in srgb, var(--card) 55%, transparent)",
          border: "1px solid color-mix(in srgb, var(--border) 80%, transparent)",
          backdropFilter: "blur(12px)",
        }}
      >
        <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" aria-hidden="true">
          <path d="M12 3 22 21H2L12 3Z" fill="var(--accent)" />
          <path d="M12 12.5 16.5 19H7.5L12 12.5Z" fill="var(--background)" fillOpacity="0.45" />
        </svg>
      </div>
    </div>
  )
}

const CATALOG_RARITY: Record<string, Rarity> = {
  "#4b69ff": "milspec",
  "#8847ff": "restricted",
  "#d32ce6": "classified",
  "#eb4b4b": "covert",
  "#e4ae39": "contraband",
}

function pickHeroCards(listings: Skin[], catalog: Record<string, WeaponCatalogEntry> | null, priceRevision: number): ArtPools {
  const live = (rarities: Rarity[]): ArtCard[] => listings
    .filter((skin) => rarities.includes(skin.rarity) && skin.img && !skin.img.endsWith("placeholder.svg"))
    .sort((a, b) => b.price - a.price || b.listedAt - a.listedAt)
    .map((skin) => ({
      name: `${skin.type} | ${skin.title}`,
      image: skin.img,
      price: skin.price,
      rarity: skin.rarity,
      float: skin.storedFloat,
    }))

  const fromCatalog = (colors: string[]): ArtCard[] => {
    if (!catalog) return []
    const wanted = new Set(colors.map((color) => color.toLowerCase()))
    const items: ArtCard[] = []
    for (const [weapon, entry] of Object.entries(catalog)) {
      for (const skin of entry.skins) {
        const color = skin.color.toLowerCase()
        const rarity = CATALOG_RARITY[color]
        if (!rarity || !wanted.has(color) || !skin.image) continue
        items.push({
          name: `${weapon} | ${skinLabel(skin)}`,
          image: skin.image,
          price: priceRevision >= 0 ? skinQuotePrice(weapon, skin) : null,
          rarity,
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
