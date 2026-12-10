"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Heart } from "lucide-react"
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
import { getActiveListings, subscribeListings, syncListings, type Listing } from "@/lib/listings"
import { listingToSkin } from "@/lib/listing-to-skin"
import { headerPanelClass } from "@/components/header-panel"
import { cn } from "@/lib/utils"
import { LoginGate } from "@/components/login-gate"
import { useI18n } from "@/lib/i18n"

export function WishlistSheet({
  open,
  onOpenChange,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
} = {}) {
  const { wishlist, toggleWishlist, addToCart, isLoggedIn } = useMarket()
  const { t } = useI18n()
  const [listings, setListings] = useState<Listing[]>(() => getActiveListings())
  const [checkoutOpen, setCheckoutOpen] = useState(false)

  useEffect(() => {
    void syncListings()
    return subscribeListings(() => setListings([...getActiveListings()]))
  }, [])

  const wishedListings = listings.filter((l) => wishlist.includes(l.id))

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <button
          className={cn(
            "group relative hidden h-11 w-11 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] transition-colors md:flex",
            wishlist.length > 0 && "border-favorite/40",
          )}
          aria-label={t("header.openWishlist")}
        >
          <Heart
            className={cn(
              "h-[18px] w-[18px] transition-colors",
              wishlist.length > 0
                ? "fill-favorite text-favorite"
                : "text-muted-foreground group-hover:fill-favorite group-hover:text-favorite",
            )}
          />
          {wishlist.length > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-favorite px-1 text-[10px] font-extrabold text-white">
              {wishlist.length}
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent className={cn(headerPanelClass, "flex w-full flex-col gap-0 rounded-none p-0 sm:max-w-md")}>
        <SheetHeader className="border-b border-[#232839] px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-[#EEF0F7]">
            <Heart className="h-5 w-5 fill-favorite text-favorite" />
            {t("wishlist.title")}
            <span className="text-sm font-normal text-[#9AA1B5]">({wishedListings.length})</span>
          </SheetTitle>
          <SheetDescription className="sr-only">{t("wishlist.savedDesc")}</SheetDescription>
        </SheetHeader>

        {!isLoggedIn ? (
          <div className="flex flex-1 flex-col">
            <LoginGate />
            <div className="flex justify-center pb-4">
              <Link
                href="/market"
                className="inline-flex min-h-11 items-center rounded-[12px] bg-brand px-5 text-sm font-bold text-[#0B0D14]"
              >
                {t("empty.browseMarket")}
              </Link>
            </div>
          </div>
        ) : wishedListings.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <Heart className="h-10 w-10 text-[#9AA1B5]" />
            <p className="text-sm text-[#9AA1B5]">{t("wishlist.empty")}</p>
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
              {wishedListings.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded-[10px] bg-[#1A1F33]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.img || "/placeholder.svg"}
                      alt={item.name}
                      className="max-h-12 max-w-[85%] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#EEF0F7]">{item.name}</p>
                    <span className="font-bold text-brand">{formatPrice(item.priceTry)}</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => addToCart({
                        id: 0,
                        listingId: item.id,
                        type: item.type,
                        title: item.name,
                        img: item.img,
                        price: item.priceTry,
                        exterior: "FT",
                        rarity: "milspec",
                        float: 0,
                        oldPrice: item.priceTry,
                        discount: 0,
                        isST: item.stattrak,
                        isSV: item.souvenir,
                        popularity: 50,
                        listedAt: item.listedAt,
                        owner: "other",
                        stickers: [],
                      })}
                      className="h-7 rounded-[10px] bg-brand px-2 text-[11px] font-bold uppercase text-[#0B0D14] hover:bg-brand/90 focus-visible:border-brand focus-visible:ring-brand"
                    >
                      {t("wishlist.add")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleWishlist({
                        id: 0,
                        listingId: item.id,
                        type: item.type,
                        title: item.name,
                        img: item.img,
                        price: item.priceTry,
                        exterior: "FT",
                        rarity: "milspec",
                        float: 0,
                        oldPrice: item.priceTry,
                        discount: 0,
                        isST: item.stattrak,
                        isSV: item.souvenir,
                        popularity: 50,
                        listedAt: item.listedAt,
                        owner: "other",
                        stickers: [],
                      })}
                      className="h-7 px-2 text-[11px] text-[#9AA1B5] hover:bg-[#1A1F33] hover:text-destructive focus-visible:border-brand focus-visible:ring-brand"
                    >
                      {t("wishlist.remove")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
        <SheetFooter className="border-t border-[#232839] px-5 py-4">
            <Button
              onClick={() => {
                for (const item of wishedListings) addToCart(listingToSkin(item))
                if (wishedListings.length > 0) setCheckoutOpen(true)
              }}
              disabled={wishedListings.length === 0}
              className={cn(
                "min-h-11 w-full font-semibold disabled:opacity-100",
                wishedListings.length === 0
                  ? "bg-[#232839] text-[#9AA1B5] hover:bg-[#232839]"
                  : "bg-brand text-[#0B0D14] hover:bg-brand/90 focus-visible:border-brand focus-visible:ring-brand",
              )}
            >
              {t("cart.checkout")}
            </Button>
          </SheetFooter>
      </SheetContent>
    </Sheet>
    <CheckoutDialog open={checkoutOpen} onOpenChange={setCheckoutOpen} />
    </>
  )
}
