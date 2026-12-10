"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Banknote, Bell, ChevronDown, ExternalLink, Gavel, Globe, Heart, LogOut, Moon, MoreHorizontal, Plus, Search, Settings, ShoppingBag, Sun, Tag, User, Wallet, X } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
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
import { useCurrency } from "@/lib/currency"
import { CURRENCIES } from "@/lib/currencies"
import { apiFetch } from "@/lib/api-client"
import { startSteamLogin } from "@/lib/steam-login"
import { headerPanelClass, headerRowActiveClass, headerRowClass } from "@/components/header-panel"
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
  const { code: currencyCode, setCode: setCurrencyCode, rates } = useCurrency()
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
  const [searchOpen, setSearchOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [wishlistOpen, setWishlistOpen] = useState(false)

  useEffect(() => {
    if (search !== undefined) setHeaderQuery(search)
  }, [search])
  const currentLang = LANGS.find((l) => l.code === lang) ?? LANGS[0]

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!searchOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false)
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [searchOpen])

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
  const currencies = CURRENCIES.filter((c) => c.code === "TRY" || rates[c.code])
  const currency = currencies.find((c) => c.code === currencyCode) ?? CURRENCIES[0]
  const submitSearch = (value: string) => {
    const query = value.trim()
    setHeaderQuery(query)
    onSearch?.(query)
    setSearchOpen(false)
    router.push(query ? `/market?q=${encodeURIComponent(query)}` : "/market")
  }
  const mobileTools = (
    <>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className={cn(headerRowClass, "md:hidden")}>
          <Globe className="h-4 w-4" />
          {t("header.language")}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className={cn(headerPanelClass, "max-h-72 overflow-y-auto p-1.5")}>
          {LANGS.map((l) => (
            <DropdownMenuItem
              key={l.code}
              onClick={() => setLang(l.code)}
              className={cn(headerRowClass, l.code === lang && headerRowActiveClass)}
            >
              {l.label}
              <span className="ml-auto text-xs text-[#9AA1B5]">{l.short}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuSub>
        <DropdownMenuSubTrigger className={cn(headerRowClass, "md:hidden")}>
          <span className="w-4 text-center text-xs font-bold text-brand">{currency.symbol}</span>
          {t("header.currency")}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className={cn(headerPanelClass, "max-h-72 overflow-y-auto p-1.5")}>
          {currencies.map((c) => (
            <DropdownMenuItem
              key={c.code}
              onClick={() => setCurrencyCode(c.code)}
              className={cn(headerRowClass, c.code === currencyCode && headerRowActiveClass)}
            >
              <span className="w-8 text-xs text-[#9AA1B5]">{c.symbol}</span>
              {c.code}
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      <DropdownMenuItem className={cn(headerRowClass, "md:hidden")} onClick={() => setNotifOpen(true)}>
        <Bell className="h-4 w-4" />
        {t("notif.title")}
      </DropdownMenuItem>
      <DropdownMenuItem className={cn(headerRowClass, "md:hidden")} onClick={() => setWishlistOpen(true)}>
        <Heart className="h-4 w-4" />
        {t("wishlist.title")}
      </DropdownMenuItem>
    </>
  )

  return (
    <>
      <header className="overflow-x-clip border-b border-[#232839] bg-[#0B0D14]">
        <div className="mx-auto flex h-16 w-full min-w-0 max-w-[1520px] items-center gap-1 px-2 sm:gap-2 sm:px-4 md:gap-3 md:px-6">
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
          <span className="hidden font-display text-xl font-bold tracking-tight text-[#EEF0F7] sm:inline">SkinApex</span>
        </button>
        <Link
          href="/market"
          aria-current={marketOn ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-semibold sm:px-2",
            marketOn ? "text-brand" : "text-[#EEF0F7]",
          )}
        >
          {t("header.market")}
        </Link>
        <Link
          href="/sell"
          aria-current={sellOn ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 shrink-0 items-center px-1 text-sm font-semibold sm:px-2",
            sellOn ? "text-brand" : "text-[#9AA1B5] hover:text-[#EEF0F7]",
          )}
        >
          {t("header.sell")}
        </Link>
          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] text-[#EEF0F7] md:hidden"
            aria-label={t("search.placeholder")}
            onClick={() => setSearchOpen(true)}
          >
            <Search className="h-4 w-4" />
          </button>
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
              className="flex h-11 w-11 shrink-0 items-center justify-center gap-2 rounded-[12px] border border-[#232839] bg-[#12151F] px-0 text-xs font-semibold text-[#EEF0F7] lg:w-auto lg:px-3"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#9AA1B5]" fill="currentColor" aria-hidden="true">
                <path d="M11.98 0C5.67 0 .5 4.87.02 11.06l6.43 2.66a3.4 3.4 0 0 1 1.92-.59l2.86-4.15v-.06a4.54 4.54 0 1 1 4.54 4.54h-.1l-4.08 2.92.01.4a3.41 3.41 0 0 1-6.76.66L.07 15.4C1.52 20.4 6.32 24 11.98 24 18.62 24 24 18.63 24 12S18.62 0 11.98 0zM7.55 18.21l-1.47-.61a2.56 2.56 0 0 0 1.33 1.26 2.56 2.56 0 0 0 3.34-1.38 2.55 2.55 0 0 0 0-1.95 2.55 2.55 0 0 0-1.39-1.39 2.56 2.56 0 0 0-1.96-.02l1.52.63a1.88 1.88 0 1 1-1.45 3.47zm10.74-9.16a3.03 3.03 0 1 0-6.06 0 3.03 3.03 0 0 0 6.06 0zm-5.3 0a2.27 2.27 0 1 1 4.54 0 2.27 2.27 0 0 1-4.54 0z" />
              </svg>
              <span className="hidden lg:inline">{t("header.loginSteam")}</span>
            </button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("header.language")}
              className="hidden min-h-11 items-center gap-1.5 rounded-[12px] border border-[#232839] bg-[#12151F] px-3 text-xs text-[#EEF0F7] md:flex"
            >
              <Globe className="h-3.5 w-3.5" />
              {currentLang.short}
              <ChevronDown className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(headerPanelClass, "p-1.5")}>
              {LANGS.map((l) => (
                <DropdownMenuItem
                  key={l.code}
                  onClick={() => setLang(l.code)}
                  className={cn(headerRowClass, l.code === lang && headerRowActiveClass)}
                >
                  <Globe className="h-3.5 w-3.5" />
                  {l.label}
                  <span className="ml-auto text-xs text-[#9AA1B5]">{l.short}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <CurrencySwitch />

          <NotificationsBell open={notifOpen} onOpenChange={setNotifOpen} />
          <WishlistSheet open={wishlistOpen} onOpenChange={setWishlistOpen} />
          <CartSheet />

          {!isLoggedIn && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={t("header.more")}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] text-[#EEF0F7] outline-none focus-visible:ring-2 focus-visible:ring-brand md:hidden"
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className={cn(headerPanelClass, "w-56 p-1.5")}>
                {mobileTools}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {isLoggedIn && (
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <WalletBalance
              amount={wallet}
              className="hidden text-sm font-semibold tabular-nums text-brand md:inline"
            />
            <button
              type="button"
              onClick={() => setDepositOpen(true)}
              aria-label={t("header.deposit")}
              className="hidden h-11 w-11 items-center justify-center rounded-[12px] bg-brand text-[#0B0D14] md:flex"
            >
              <Plus className="h-4 w-4" strokeWidth={2.75} />
            </button>
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
              <ChevronDown className="hidden h-4 w-4 text-[#9AA1B5] sm:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className={cn(headerPanelClass, "w-56 p-1.5")}>
              <div className="px-2 py-1.5">
                <p className="text-sm font-semibold text-[#EEF0F7]">{displayName}</p>
                <WalletBalance amount={wallet} className="text-xs font-bold text-brand" />
              </div>
              <DropdownMenuSeparator className="bg-[#232839] md:hidden" />
              {mobileTools}
              <DropdownMenuSeparator className="bg-[#232839]" />
              <ProfileSheet trigger={
                <DropdownMenuItem
                  onSelect={(e) => e.preventDefault()}
                  className={headerRowClass}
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
                    className={headerRowClass}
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
                    className={headerRowClass}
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
                    className={headerRowClass}
                  >
                    <Tag className="h-4 w-4" />
                    {t("header.mySales")}
                  </DropdownMenuItem>
                }
              />
              {isAdmin && (
                <DropdownMenuItem asChild className={headerRowClass}>
                  <Link href="/admin">
                    <Gavel className="h-4 w-4" />
                    {t("header.admin")}
                  </Link>
                </DropdownMenuItem>
              )}
              {steamProfile?.steamId && (
                <>

                  <DropdownMenuItem asChild className={headerRowClass}>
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
                    className={headerRowClass}
              >
                <Settings className="h-4 w-4" />
                {t("header.tradeUrl")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[#232839]" />
              <DropdownMenuItem
                onClick={() => setDepositOpen(true)}
                className={cn(headerRowClass, "text-brand focus:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] focus:text-brand data-[highlighted]:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] data-[highlighted]:text-brand")}
              >
                <Wallet className="h-4 w-4" />
                {t("header.deposit")}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setWithdrawOpen(true)}
                    className={headerRowClass}
              >
                <Banknote className="h-4 w-4" />
                {t("header.withdraw")}
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[#232839]" />
              <DropdownMenuItem
                onClick={(e) => {
                  e.preventDefault()
                  setTheme(isDark ? "light" : "dark")
                }}
                    className={headerRowClass}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {isDark ? t("header.theme.light") : t("header.theme.dark")}
              </DropdownMenuItem>
              {isLoggedIn && (
                <>
                  <DropdownMenuSeparator className="bg-[#232839]" />
                  <DropdownMenuItem
                    onClick={logout}
                    className={cn(headerRowClass, "text-destructive focus:bg-destructive/10 focus:text-destructive data-[highlighted]:bg-destructive/10 data-[highlighted]:text-destructive")}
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

      {searchOpen && (
        <div className="fixed inset-0 z-[80] bg-[#0B0D14]/95 p-4 md:hidden">
          <form
            className="mx-auto flex w-full max-w-lg items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              const data = new FormData(event.currentTarget)
              submitSearch(String(data.get("q") ?? ""))
            }}
          >
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA1B5]" />
              <input
                name="q"
                autoFocus
                defaultValue={search ?? headerQuery}
                placeholder={t("search.placeholder")}
                aria-label={t("search.placeholder")}
                className="h-11 w-full rounded-[14px] border border-[#232839] bg-[#12151F] pl-10 pr-3 text-sm text-[#EEF0F7] outline-none placeholder:text-[#9AA1B5] focus-visible:ring-2 focus-visible:ring-brand"
              />
            </label>
            <button
              type="button"
              aria-label={t("header.closeSearch")}
              onClick={() => setSearchOpen(false)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#232839] text-[#EEF0F7]"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
      <DepositDialog open={depositOpen} onOpenChange={setDepositOpen} />
      <WithdrawDialog open={withdrawOpen} onOpenChange={setWithdrawOpen} />
      <TradeUrlDialog open={tradeUrlOpen} onOpenChange={setTradeUrlOpen} />
    </>
  )
}
