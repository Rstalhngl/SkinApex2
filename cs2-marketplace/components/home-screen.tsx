"use client"

import type { ReactNode } from "react"
import { ArrowRight, Clock, ShieldCheck, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"
import { PLATFORM_COMMISSION } from "@/lib/money"
import { formatPrice, type Skin } from "@/lib/skins"
import { WEAPON_COVERS } from "@/lib/weapon-covers"
import { cn } from "@/lib/utils"

const HERO = ["AWP", "AK-47", "Karambit"] as const
const SPOTLIGHT = ["M4A4", "Butterfly Knife", "Desert Eagle", "USP-S", "Glock-18", "Specialist Gloves"] as const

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
  const featured = [...listings].sort((a, b) => b.price - a.price).slice(0, 8)
  const fee = `${Math.round(PLATFORM_COMMISSION * 100)}%`

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-6 md:px-10">
      <section className="grid items-center gap-8 overflow-hidden rounded-3xl border border-white/10 bg-[#0c121c] px-6 py-8 md:grid-cols-[1.15fr_0.85fr] md:px-10 md:py-12">
        <div className="relative z-10 max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7dd3fc]">{t("home.kicker")}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white md:text-5xl">{t("home.heroTitle")}</h1>
          <p className="mt-4 text-sm leading-6 text-white/70 md:text-base">{t("home.heroBody")}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button type="button" onClick={onBrowse} className="h-11 bg-[#3ddc84] px-5 font-semibold text-[#062015] hover:bg-[#34c978]">
              {t("home.browse")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onSell}
              className="h-11 border-white/15 bg-white/5 px-5 text-white hover:bg-white/10"
            >
              {t("home.sell")}
            </Button>
          </div>
        </div>
        <div className="relative mx-auto h-[280px] w-full max-w-md">
          <div className="absolute inset-6 rounded-full bg-[#38bdf8]/20 blur-3xl" />
          {HERO.map((weapon, index) => {
            const cover = WEAPON_COVERS[weapon]
            return (
              <button
                key={weapon}
                type="button"
                onClick={onBrowse}
                className={cn(
                  "absolute overflow-hidden rounded-2xl border border-white/10 bg-[#121820] shadow-2xl transition-transform hover:-translate-y-1",
                  index === 0 && "left-0 top-8 z-10 h-48 w-40",
                  index === 1 && "left-1/2 top-0 z-20 h-52 w-44 -translate-x-1/2",
                  index === 2 && "right-0 top-12 z-10 h-48 w-40",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cover.image} alt="" referrerPolicy="no-referrer" className="h-28 w-full object-contain p-2" />
                <span
                  className="absolute inset-x-0 bottom-0 px-3 py-2"
                  style={{ background: `linear-gradient(to top, ${cover.color}cc, transparent)` }}
                >
                  <span className="block truncate text-[11px] text-white/70">{weapon}</span>
                  <span className="block truncate text-sm font-semibold text-white">{cover.skin}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Tag className="h-4 w-4" />} value={fee} label={t("home.statFeeHint")} />
        <Stat value={t("home.statListed", { n: listings.length })} label={t("home.statListedHint")} />
        <Stat icon={<Clock className="h-4 w-4" />} value={t("home.statDelivery")} label={t("home.statDeliveryHint")} />
        <Stat icon={<ShieldCheck className="h-4 w-4" />} value={t("home.statLogin")} label={t("home.statLoginHint")} />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">{t("home.featured")}</h2>
          <button type="button" onClick={onBrowse} className="text-sm font-medium text-primary hover:underline">
            {t("home.browse")}
          </button>
        </div>
        {featured.length > 0 ? (
          <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {featured.map((skin) => (
              <button
                key={skin.listingId ?? skin.id}
                type="button"
                onClick={() => onOpenListing(skin)}
                className="w-[180px] shrink-0 overflow-hidden rounded-xl border border-border bg-card text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={skin.img} alt="" className="h-28 w-full object-contain p-2" />
                <span className="block px-3 pb-3">
                  <span className="block truncate text-[11px] text-muted-foreground">{skin.type}</span>
                  <span className="block truncate text-sm font-semibold text-foreground">{skin.title}</span>
                  <span className="mt-1 block text-sm font-semibold text-[#3ddc84]">{formatPrice(skin.price)}</span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SPOTLIGHT.map((weapon) => {
              const cover = WEAPON_COVERS[weapon]
              return (
                <button
                  key={weapon}
                  type="button"
                  onClick={onBrowse}
                  className="w-[180px] shrink-0 overflow-hidden rounded-xl border border-border bg-card text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cover.image} alt="" referrerPolicy="no-referrer" className="h-28 w-full object-contain p-2" />
                  <span className="block px-3 pb-3">
                    <span className="block truncate text-[11px] text-muted-foreground">{weapon}</span>
                    <span className="block truncate text-sm font-semibold text-foreground">{cover.skin}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <article className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-base font-semibold text-foreground">{t("home.sellCardTitle")}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("home.sellCardBody")}</p>
          <Button type="button" onClick={onSell} className="mt-4 bg-[#3ddc84] font-semibold text-[#062015] hover:bg-[#34c978]">
            {t("home.sell")}
          </Button>
        </article>
        <article className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-base font-semibold text-foreground">{t("home.deliverTitle")}</h3>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("home.deliverBody")}</p>
        </article>
      </section>
    </div>
  )
}

function Stat({ icon, value, label }: { icon?: ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-4">
      <div className="flex items-center gap-2 text-foreground">
        {icon}
        <p className="text-lg font-semibold">{value}</p>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  )
}
