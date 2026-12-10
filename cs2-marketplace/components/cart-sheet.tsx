"use client"

import { useState } from "react"
import Link from "next/link"
import { ShoppingCart, Trash2, X } from "lucide-react"
import { CheckoutDialog } from "@/components/checkout-dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useMarket } from "@/components/market-provider"
import { formatPrice } from "@/lib/skins"
import { headerPanelClass } from "@/components/header-panel"
import { cn } from "@/lib/utils"
import { LoginGate } from "@/components/login-gate"
import { useI18n } from "@/lib/i18n"

export function CartSheet() {
  const { cart, cartTotal, removeFromCart, wallet, isLoggedIn } = useMarket()
  const { t } = useI18n()
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const insufficient = cartTotal > wallet

  return (
    <>
      <Sheet>
      <SheetTrigger asChild>
        <button
          className="relative flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] text-[#EEF0F7]"
          aria-label={t("header.openCart")}
        >
          <ShoppingCart className="h-[18px] w-[18px]" />
          {cart.length > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-extrabold text-[#0B0D14]">
              {cart.length}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent className={cn(headerPanelClass, "flex w-full flex-col gap-0 rounded-none p-0 sm:max-w-md")}>
        <SheetHeader className="border-b border-[#232839] px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-[#EEF0F7]">
            <ShoppingCart className="h-5 w-5 text-brand" />
            {t("cart.title")}
            <span className="text-sm font-normal text-[#9AA1B5]">({cart.length})</span>
          </SheetTitle>
          <SheetDescription className="sr-only">{t("cart.itemsDesc")}</SheetDescription>
        </SheetHeader>

        {!isLoggedIn ? (
          <div className="flex flex-1 flex-col">
            <LoginGate />
            <div className="flex justify-center pb-8">
              <Link
                href="/market"
                className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
              >
                {t("empty.browseMarket")}
              </Link>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <ShoppingCart className="h-10 w-10 text-[#9AA1B5]" />
            <p className="text-sm text-[#9AA1B5]">{t("cart.empty")}</p>
            <Link
              href="/market"
              className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
            >
              {t("empty.browseMarket")}
            </Link>
          </div>
        ) : (
          <ScrollArea className="flex-1">
            <ul className="divide-y divide-[#232839]">
              {cart.map((item, index) => (
                <li key={item.listingId ?? `cart-${index}`} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-[10px] bg-[#1A1F33]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.img || "/placeholder.svg"}
                      alt={`${item.type} ${item.title}`}
                      className="max-h-12 max-w-[85%] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-semibold text-[#9AA1B5]">
                      {item.type}
                    </p>
                    <p className="truncate text-sm font-semibold text-[#EEF0F7]">{item.title}</p>
                    <p className="text-xs text-[#9AA1B5]">{item.exterior}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="font-bold text-brand">{formatPrice(item.price)}</span>
                    <button
                      onClick={() => item.listingId && removeFromCart(item.listingId)}
                      className="text-[#9AA1B5] transition-colors hover:text-destructive"
                      aria-label={t("cart.removeItem")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}

        <SheetFooter className="border-t border-[#232839] px-5 py-4">
          <div className="w-full space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#9AA1B5]">{t("cart.wallet")}</span>
              <span className="font-semibold text-[#EEF0F7]">{formatPrice(wallet)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#9AA1B5]">{t("cart.total")}</span>
              <span className="text-lg font-bold text-brand">{formatPrice(cartTotal)}</span>
            </div>
            {insufficient && cart.length > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-destructive">
                <X className="h-3.5 w-3.5" /> {t("cart.insufficient")}
              </p>
            )}
            <Button
              onClick={() => setCheckoutOpen(true)}
              disabled={cart.length === 0}
              className={cn(
                "min-h-11 w-full font-semibold disabled:opacity-100",
                cart.length === 0
                  ? "bg-[#232839] text-[#9AA1B5] hover:bg-[#232839]"
                  : "bg-brand text-[#0B0D14] hover:bg-brand/90 focus-visible:border-brand focus-visible:ring-brand",
              )}
            >
              {t("cart.checkout")}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
      </Sheet>
      <CheckoutDialog open={checkoutOpen} onOpenChange={setCheckoutOpen} />
    </>
  )
}
