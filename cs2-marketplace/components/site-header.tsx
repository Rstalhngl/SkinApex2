"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Banknote, ChevronDown, ExternalLink, Gavel, Globe, LogOut, Moon, Plus, Search, Settings, ShoppingBag, Sun, Tag, User, Wallet } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CartSheet } from "@/components/cart-sheet"
import { WishlistSheet } from "@/components/wishlist-sheet"
import { DepositDialog } from "@/components/deposit-dialog"
import { TradeUrlDialog } from "@/components/trade-url-dialog"
import { WithdrawDialog } from "@/components/withdraw-dialog"
import { NotificationsBell } from "@/components/notifications-bell"
import { OrdersSheet } from "@/components/orders-sheet"
import { ProfileSheet } from "@/components/profile-sheet"
import { useMarket } from "@/components/market-provider"
import { CURRENT_USER, formatPrice, steamInventoryUrl, steamProfileUrl } from "@/lib/skins"
import { usableSteamName } from "@/lib/steam-name"
import { WalletBalance } from "@/components/wallet-balance"
import { CurrencySwitch } from "@/components/currency-switch"
import { LANGS, useI18n } from "@/lib/i18n"
import { apiFetch } from "@/lib/api-client"
import { startSteamLogin } from "@/lib/steam-login"
import { cn } from "@/lib/utils"

export function SiteHeader({
  onResetFilters,
  onShowMyListings,
  search,
  onSearch,
}: {
  onResetFilters: () => void
  onShowMyListings: () => void
  search?: string
  onSearch?: (value: string) => void
}) {
  const { wallet, isLoggedIn, steamProfile, logout } = useMarket()
  const { lang, setLang, t } = useI18n()
  const pathname = usePathname()
  const router = useRouter()
  const marketOn = pathname === "/market"
  const sellOn = pathname === "/sell"
  const { resolvedTheme, setTheme } = useTheme()
  const [depositOpen, setDepositOpen] = useState(false)
  const [tradeUrlOpen, setTradeUrlOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [headerQuery, setHeaderQuery] = useState(search ?? "")

  useEffect(() => {
    if (search !== undefined) setHeaderQuery(search)
  }, [search])
  const currentLang = LANGS.find((l) => l.code === lang) ?? LANGS[0]

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!isLoggedIn) {
      setIsAdmin(false)
      return
    }
    void apiFetch("/api/admin/me")
      .then((res) => res.json())
      .then((data: { isAdmin?: boolean }) => setIsAdmin(Boolean(data.isAdmin)))
      .catch(() => setIsAdmin(false))
  }, [isLoggedIn])
  const isDark = !mounted || resolvedTheme === "dark"

  const displayName = steamProfile
    ? usableSteamName(steamProfile.steamName, steamProfile.steamId) ?? t("profile.unnamed")
    : t("header.guestName")
  const displayAvatar = steamProfile?.steamAvatar ?? null

  return (
    <>
      <header className="border-b border-[#232839] bg-[#0B0D14]">
        <div className="mx-auto flex h-16 w-full max-w-[1296px] items-center gap-3 px-6">
        <button onClick={onResetFilters} className="group flex min-h-11 shrink-0 items-center gap-2" aria-label={t("header.home")}>
          <span className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-[12px] bg-[#12151F] ring-1 ring-inset ring-[#232839]">
            <svg viewBox="0 0 24 24" className="relative h-7 w-7" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="apex-grad" x1="12" y1="2" x2="12" y2="22" gradientUnits="userSpaceOnUse">
                  <stop stopColor="var(--accent)" />
                  <stop offset="1" stopColor="#8B7CFF" />
                </linearGradient>
              </defs>
              <path d="M12 3 22 21H2L12 3Z" fill="url(#apex-grad)" />
              <path
                d="M12 3 16.4 10.6C15.7 10.9 15.2 10.1 14.5 10.5 13.9 10.9 13.2 10.1 12.6 10.6 12.4 10.8 11.6 10.8 11.4 10.6 10.8 10.1 10.1 10.9 9.5 10.5 8.8 10.1 8.3 10.9 7.6 10.6L12 3Z"
                fill="#ffffff"
              />
              <path d="M12 12.5 16.5 19H7.5L12 12.5Z" fill="#0b1220" fillOpacity="0.4" />
            </svg>
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-[#EEF0F7]">SkinApex</span>
        </button>
        <Link
          href="/market"
          aria-current={marketOn ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold",
            marketOn ? "text-brand" : "text-[#EEF0F7]",
          )}
        >
          {t("header.market")}
        </Link>
        <Link
          href="/sell"
          aria-current={sellOn ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold",
            sellOn ? "text-brand" : "text-[#9AA1B5] hover:text-[#EEF0F7]",
          )}
        >
          {t("header.sell")}
        </Link>
          <label className="relative mx-auto hidden h-11 min-w-0 flex-1 items-center md:flex">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-[#9AA1B5]" />
            <input
              value={search ?? headerQuery}
              onChange={(event) => {
                const value = event.target.value
                setHeaderQuery(value)
                onSearch?.(value)
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                const value = event.currentTarget.value.trim()
                router.push(value ? `/market?q=${encodeURIComponent(value)}` : "/market")
              }}
              placeholder={t("search.placeholder")}
              aria-label={t("search.placeholder")}
              className="h-11 w-full rounded-[14px] border border-[#232839] bg-[#12151F] pl-10 pr-3 text-sm text-[#EEF0F7] outline-none placeholder:text-[#9AA1B5]"
            />
          </label>

        <div className="ml-auto flex items-center gap-2">
          {!isLoggedIn && (
            <button
              type="button"
              onClick={startSteamLogin}
              className="flex min-h-11 items-center gap-2 rounded-[12px] border border-[#232839] bg-[#12151F] px-3 text-xs font-semibold text-[#EEF0F7]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#66c0f4]" fill="currentColor" aria-hidden="true">
                <path d="M11.98 0C5.67 0 .5 4.87.02 11.06l6.43 2.66a3.4 3.4 0 0 1 1.92-.59l2.86-4.15v-.06a4.54 4.54 0 1 1 4.54 4.54h-.1l-4.08 2.92.01.4a3.41 3.41 0 0 1-6.76.66L.07 15.4C1.52 20.4 6.32 24 11.98 24 18.62 24 24 18.63 24 12S18.62 0 11.98 0zM7.55 18.21l-1.47-.61a2.56 2.56 0 0 0 1.33 1.26 2.56 2.56 0 0 0 3.34-1.38 2.55 2.55 0 0 0 0-1.95 2.55 2.55 0 0 0-1.39-1.39 2.56 2.56 0 0 0-1.96-.02l1.52.63a1.88 1.88 0 1 1-1.45 3.47zm10.74-9.16a3.03 3.03 0 1 0-6.06 0 3.03 3.03 0 0 0 6.06 0zm-5.3 0a2.27 2.27 0 1 1 4.54 0 2.27 2.27 0 0 1-4.54 0z" />
              </svg>
              <span className="hidden lg:inline">{t("header.loginSteam")}</span>
            </button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("header.language")}
              className="hidden min-h-11 items-center gap-1.5 rounded-[12px] border border-[#232839] bg-[#12151F] px-3 text-xs text-[#EEF0F7] sm:flex"
            >
              <Globe className="h-3.5 w-3.5" />
              {currentLang.short}
              <ChevronDown className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-border bg-card">
              {LANGS.map((l) => (
                <DropdownMenuItem
                  key={l.code}
                  onClick={() => setLang(l.code)}
                  className={cn(
                    "cursor-pointer text-foreground focus:bg-input focus:text-primary",
                    l.code === lang && "text-primary",
                  )}
                >
                  <Globe className="h-3.5 w-3.5" />
                  {l.label}
                  <span className="ml-auto text-xs text-muted-foreground">{l.short}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <CurrencySwitch />

          <NotificationsBell />
          <WishlistSheet />
          <CartSheet />

          {isLoggedIn && (
          <div className="flex items-center gap-2">
            <WalletBalance
              amount={wallet}
              className="text-sm font-semibold tabular-nums text-brand"
            />
            <button
              type="button"
              onClick={() => setDepositOpen(true)}
              aria-label={t("header.deposit")}
              className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-brand text-[#0B0D14]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.75} />
            </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <span className="h-11 w-11 overflow-hidden rounded-[12px] bg-[#12151F]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={displayAvatar || "/placeholder.svg"}
                  alt={displayName}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </span>
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 border-border bg-card">
              <div className="px-2 py-1.5">
                <p className="text-sm font-semibold text-foreground">{displayName}</p>
                <WalletBalance amount={wallet} className="text-xs font-bold text-brand" />
              </div>
              <DropdownMenuSeparator className="bg-border" />
              <ProfileSheet trigger={
                <DropdownMenuItem
                  onSelect={(e) => e.preventDefault()}
                  className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
                >
                  <User className="h-4 w-4" />
                  {t("header.profile")}
                </DropdownMenuItem>
              } />
              <ProfileSheet
                initialTab="listings"
                trigger={
                  <DropdownMenuItem
                    onSelect={(e) => e.preventDefault()}
                    className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
                  >
                    <Tag className="h-4 w-4" />
                    {t("header.myListings")}
                  </DropdownMenuItem>
                }
              />
              <OrdersSheet
                initialTab="purchases"
                trigger={
                  <DropdownMenuItem
                    onSelect={(e) => e.preventDefault()}
                    className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {t("header.myPurchases")}
                  </DropdownMenuItem>
                }
              />
              <OrdersSheet
                initialTab="sales"
                trigger={
                  <DropdownMenuItem
                    onSelect={(e) => e.preventDefault()}
                    className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
                  >
                    <Tag className="h-4 w-4" />
                    {t("header.mySales")}
                  </DropdownMenuItem>
                }
              />
              {isAdmin && (
                <DropdownMenuItem asChild className="cursor-pointer text-primary focus:bg-input focus:text-primary">
                  <Link href="/admin">
                    <Gavel className="h-4 w-4" />
                    {t("header.admin")}
                  </Link>
                </DropdownMenuItem>
              )}
              {steamProfile?.steamId && (
                <>

                  <DropdownMenuItem asChild className="cursor-pointer text-foreground focus:bg-input focus:text-primary">
                    <a
                      href={steamProfileUrl(steamProfile.steamId)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                        <path d="M11.98 0C5.67 0 .5 4.87.02 11.06l6.43 2.66a3.4 3.4 0 0 1 1.92-.59l2.86-4.15v-.06a4.54 4.54 0 1 1 4.54 4.54h-.1l-4.08 2.92.01.4a3.41 3.41 0 0 1-6.76.66L.07 15.4C1.52 20.4 6.32 24 11.98 24 18.62 24 24 18.63 24 12S18.62 0 11.98 0z" />
                      </svg>
                      {t("header.steamProfile")}
                      <ExternalLink className="ml-auto h-3.5 w-3.5 opacity-50" />
                    </a>
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem
                onClick={() => setTradeUrlOpen(true)}
                className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
              >
                <Settings className="h-4 w-4" />
                {t("header.tradeUrl")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                onClick={() => setDepositOpen(true)}
                className="cursor-pointer text-brand focus:bg-brand/10 focus:text-brand"
              >
                <Wallet className="h-4 w-4" />
                {t("header.deposit")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setWithdrawOpen(true)}
                className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
              >
                <Banknote className="h-4 w-4" />
                {t("header.withdraw")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault()
                  setTheme(isDark ? "light" : "dark")
                }}
                className="cursor-pointer text-foreground focus:bg-input focus:text-primary"
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {isDark ? t("header.theme.light") : t("header.theme.dark")}
              </DropdownMenuItem>
              {isLoggedIn && (
                <>
                  <DropdownMenuSeparator className="bg-border" />
                  <DropdownMenuItem
                    onClick={logout}
                    className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <LogOut className="h-4 w-4" />
                    {t("header.logout")}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          </div>
          )}
        </div>
        </div>
      </header>

      <DepositDialog open={depositOpen} onOpenChange={setDepositOpen} />
      <WithdrawDialog open={withdrawOpen} onOpenChange={setWithdrawOpen} />
      <TradeUrlDialog open={tradeUrlOpen} onOpenChange={setTradeUrlOpen} />
    </>
  )
}
