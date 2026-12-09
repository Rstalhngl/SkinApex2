"use client"

import { useRef, useState } from "react"
import type { ReactNode } from "react"
import { ChevronLeft, ChevronRight, Clock, Headphones, ShieldCheck, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"
import { PLATFORM_COMMISSION } from "@/lib/money"
import { formatPrice, type Skin } from "@/lib/skins"
import { WEAPON_COVERS } from "@/lib/weapon-covers"
import { cn } from "@/lib/utils"

const SLIDE_ART = [
  ["AWP", "AK-47", "Karambit"],
  ["M4A4", "Butterfly Knife", "USP-S"],
  ["AK-47", "Glock-18", "Specialist Gloves"],
  ["AWP", "Desert Eagle", "Karambit"],
] as const

const SPOTLIGHT = ["M4A4", "AK-47", "Specialist Gloves", "AWP", "Butterfly Knife", "USP-S", "Glock-18"] as const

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
  const slides = [
    { kicker: t("home.kicker"), title: t("home.heroTitle"), body: t("home.heroBody"), cta: t("home.browse"), action: onBrowse },
    { kicker: t("home.kicker"), title: t("home.slideFeeTitle", { fee }), body: t("home.statFeeHint"), cta: t("home.browse"), action: onBrowse },
    { kicker: t("home.kicker"), title: t("home.sellCardTitle"), body: t("home.sellCardBody"), cta: t("home.sell"), action: onSell },
    { kicker: t("home.kicker"), title: t("home.deliverTitle"), body: t("home.deliverBody"), cta: t("home.browse"), action: onBrowse },
  ]
  const current = slides[slide]

  const step = (direction: number) => setSlide((value) => (value + direction + slides.length) % slides.length)
  const scrollRow = (direction: number) => rowRef.current?.scrollBy({ left: direction * 460, behavior: "smooth" })

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-6 md:px-10">
      <section className="relative grid min-h-[420px] overflow-hidden rounded-3xl border border-white/10 bg-[#07140f] md:grid-cols-[1fr_1.05fr]">
        <div className="relative z-10 flex flex-col justify-center px-6 py-10 md:px-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#d6ff4a]">{current.kicker}</p>
          <h1 className="mt-4 max-w-xl text-4xl font-semibold tracking-tight text-white md:text-5xl">{current.title}</h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/75 md:text-base">{current.body}</p>
          <Button
            type="button"
            onClick={current.action}
            className="mt-7 h-11 w-fit rounded-lg bg-[#3ddc84] px-5 font-semibold text-[#062015] hover:bg-[#34c978]"
          >
            {current.cta}
          </Button>
          <div className="mt-10 flex items-center gap-3 text-sm text-white/70">
            <button type="button" aria-label={t("nav.prev")} onClick={() => step(-1)} className="hover:text-white">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span>
              {slide + 1}/{slides.length}
            </span>
            <button type="button" aria-label={t("nav.next")} onClick={() => step(1)} className="hover:text-white">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <HeroStage weapons={SLIDE_ART[slide]} onOpen={onBrowse} />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat value={fee} label={t("home.statFeeHint")} icon={<Tag className="h-8 w-8 text-[#7CFFB2]" />} />
        <Stat value={t("home.statListed", { n: listings.length })} label={t("home.statListedHint")} icon={<ShieldCheck className="h-8 w-8 text-[#8ec5ff]" />} />
        <Stat value={t("home.statDelivery")} label={t("home.statDeliveryHint")} icon={<Clock className="h-8 w-8 text-[#d6ff4a]" />} />
        <Stat value={t("home.statLogin")} label={t("home.statLoginHint")} icon={<Headphones className="h-8 w-8 text-[#3ddc84]" />} />
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-3">
          <button type="button" onClick={onBrowse} className="flex items-center gap-2 text-lg font-semibold text-foreground hover:text-primary">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3ddc84]/15 text-xs font-bold text-[#3ddc84]">S</span>
            {t("home.marketTitle")}
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </button>
          <div className="flex gap-2">
            <button type="button" aria-label={t("nav.prev")} onClick={() => scrollRow(-1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" aria-label={t("nav.next")} onClick={() => scrollRow(1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div ref={rowRef} className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {featured.length > 0
            ? featured.map((skin) => (
                <button
                  key={skin.listingId ?? skin.id}
                  type="button"
                  onClick={() => onOpenListing(skin)}
                  className="w-[210px] shrink-0 rounded-2xl border border-white/10 bg-[#121820] p-3 text-left"
                >
                  <span className="text-[11px] font-semibold text-white/45">{skin.exterior}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={skin.img} alt="" className="mx-auto h-28 w-full object-contain" />
                  <span className="mt-2 block truncate text-xs text-white/55">{skin.type}</span>
                  <span className="block truncate text-sm font-semibold text-white">{skin.title}</span>
                  <span className="mt-2 block text-sm font-semibold text-white">{formatPrice(skin.price)}</span>
                </button>
              ))
            : SPOTLIGHT.map((weapon) => {
                const cover = WEAPON_COVERS[weapon]
                return (
                  <button
                    key={weapon}
                    type="button"
                    onClick={onBrowse}
                    className="w-[210px] shrink-0 rounded-2xl border border-white/10 bg-[#121820] p-3 text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover.image} alt="" referrerPolicy="no-referrer" className="mx-auto h-32 w-full object-contain" />
                    <span className="mt-2 block truncate text-xs text-white/55">{weapon}</span>
                    <span className="block truncate text-sm font-semibold text-white">{cover.skin}</span>
                  </button>
                )
              })}
        </div>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <Promo
          title={t("home.sellCardTitle")}
          body={t("home.sellCardBody")}
          badge={t("home.bestRates")}
          badgeClass="text-[#3ddc84]"
          image={WEAPON_COVERS["AK-47"].image}
          onClick={onSell}
        />
        <Promo
          title={t("home.deliverTitle")}
          body={t("home.deliverBody")}
          badge={t("home.fastDelivery")}
          badgeClass="text-[#f5b942]"
          image={WEAPON_COVERS["AWP"].image}
          onClick={onBrowse}
        />
      </section>

      <section className="grid gap-8 md:grid-cols-2">
        <article>
          <h2 className="text-lg font-semibold text-foreground">{t("home.guideBuyTitle")}</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{t("home.guideBuyBody")}</p>
        </article>
        <article>
          <h2 className="text-lg font-semibold text-foreground">{t("home.guideSellTitle")}</h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">{t("home.guideSellBody")}</p>
        </article>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-2xl border border-white/10 bg-[#121820] p-5 sm:flex-row sm:items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={WEAPON_COVERS["Karambit"].image} alt="" referrerPolicy="no-referrer" className="h-20 w-28 object-contain" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold text-white">{t("home.bannerTitle")}</h2>
          <p className="mt-1 text-sm text-white/60">{t("home.bannerBody")}</p>
        </div>
        <Button type="button" onClick={onBrowse} className="h-11 bg-[#3ddc84] px-5 font-semibold text-[#062015] hover:bg-[#34c978]">
          {t("home.browse")}
        </Button>
      </section>
    </div>
  )
}

function HeroStage({ weapons, onOpen }: { weapons: readonly string[]; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={weapons.join(", ")}
      className="relative min-h-[280px] overflow-hidden"
    >
      <span className="absolute inset-0 bg-[linear-gradient(118deg,#07140f_0%,#07140f_38%,#0e3a28_38%,#17824d_68%,#3ddc84_100%)]" />
      <span
        className="absolute inset-y-0 right-0 w-[70%] opacity-50"
        style={{ background: "repeating-linear-gradient(118deg, transparent 0 22px, rgba(0,0,0,0.16) 22px 44px)" }}
      />
      <Coin className="right-[18%] top-[14%] h-12 w-12" />
      <Coin className="right-[8%] top-[38%] h-8 w-8 opacity-80" />
      <Coin className="bottom-[18%] right-[28%] h-10 w-10" />
      {weapons.map((weapon, index) => {
        const cover = WEAPON_COVERS[weapon]
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={weapon}
            src={cover.image}
            alt=""
            referrerPolicy="no-referrer"
            className={cn(
              "absolute object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.45)]",
              index === 0 && "left-[8%] top-[18%] h-40 w-56 -rotate-12",
              index === 1 && "right-[6%] top-[8%] h-36 w-52 rotate-6",
              index === 2 && "bottom-[8%] right-[18%] h-36 w-48 rotate-[-18deg]",
            )}
          />
        )
      })}
    </button>
  )
}

function Coin({ className }: { className: string }) {
  return <span className={cn("absolute rounded-full bg-gradient-to-br from-[#ffe08a] to-[#e0a12a] shadow-lg", className)} />
}

function Stat({ value, label, icon }: { value: string; label: string; icon: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#121820] px-4 py-4">
      <div>
        <p className="text-xl font-semibold text-white">{value}</p>
        <p className="mt-1 text-xs text-white/55">{label}</p>
      </div>
      <span className="shrink-0">{icon}</span>
    </div>
  )
}

function Promo({
  title,
  body,
  badge,
  badgeClass,
  image,
  onClick,
}: {
  title: string
  body: string
  badge: string
  badgeClass: string
  image: string
  onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} className="grid grid-cols-[1fr_150px] items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-[#121820] p-5 text-left">
      <span>
        <span className="block text-lg font-semibold text-white">{title}</span>
        <span className="mt-2 block text-sm leading-6 text-white/60">{body}</span>
        <span className={cn("mt-4 block text-xs font-bold uppercase tracking-wide", badgeClass)}>{badge}</span>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" referrerPolicy="no-referrer" className="h-28 w-full object-contain" />
    </button>
  )
}
