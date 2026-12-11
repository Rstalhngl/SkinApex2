"use client"

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Search } from "lucide-react"
import { getActiveListings, subscribeListings, syncListings, type Listing } from "@/lib/listings"
import { collectSearchSuggestions, type SearchSuggestion } from "@/lib/search"
import { formatPrice } from "@/lib/skins"
import { useCurrency } from "@/lib/currency"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function HeaderSearchField({
  value,
  onValue,
  onSubmit,
  className,
  autoFocus = false,
}: {
  value: string
  onValue: (value: string) => void
  onSubmit: (value: string) => void
  className?: string
  autoFocus?: boolean
}) {
  const { t } = useI18n()
  useCurrency()
  const listId = useId()
  const boxRef = useRef<HTMLDivElement>(null)
  const [listings, setListings] = useState<Listing[]>(() => getActiveListings())
  const [debounced, setDebounced] = useState(value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [box, setBox] = useState<{ top: number; left: number; width: number } | null>(null)

  useEffect(() => {
    void syncListings()
    return subscribeListings(() => setListings([...getActiveListings()]))
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 150)
    return () => window.clearTimeout(timer)
  }, [value])

  const suggestions = useMemo(
    () => (debounced.trim() ? collectSearchSuggestions(listings.map(toSuggestionItem), debounced, 8) : []),
    [listings, debounced],
  )

  useEffect(() => {
    setActive(-1)
  }, [debounced])

  useEffect(() => {
    if (!open) return
    const update = () => {
      const rect = boxRef.current?.getBoundingClientRect()
      if (!rect) return
      setBox({ top: rect.bottom + 6, left: rect.left, width: rect.width })
    }
    update()
    window.addEventListener("resize", update)
    window.addEventListener("scroll", update, true)
    return () => {
      window.removeEventListener("resize", update)
      window.removeEventListener("scroll", update, true)
    }
  }, [open, suggestions.length])

  const submit = (next: string) => {
    setOpen(false)
    setActive(-1)
    onSubmit(next.trim())
  }

  const show = open && suggestions.length > 0 && box

  return (
    <div ref={boxRef} className={cn("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA1B5]" />
      <input
        value={value}
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={show ? true : false}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        placeholder={t("search.placeholder")}
        aria-label={t("search.placeholder")}
        onChange={(event) => {
          onValue(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && suggestions.length > 0) {
            event.preventDefault()
            setOpen(true)
            setActive((index) => Math.min(suggestions.length - 1, index + 1))
            return
          }
          if (event.key === "ArrowUp" && suggestions.length > 0) {
            event.preventDefault()
            setActive((index) => Math.max(-1, index - 1))
            return
          }
          if (event.key === "Escape") {
            if (!open) return
            event.preventDefault()
            setOpen(false)
            setActive(-1)
            return
          }
          if (event.key !== "Enter") return
          event.preventDefault()
          const picked = active >= 0 ? suggestions[active] : null
          submit(picked ? picked.name : value)
        }}
        className="h-11 w-full rounded-[14px] border border-[#232839] bg-[#12151F] pl-10 pr-3 text-sm text-[#EEF0F7] outline-none placeholder:text-[#9AA1B5]"
      />
      {show && createPortal(
        <ul
          id={listId}
          role="listbox"
          aria-label={t("search.placeholder")}
          className="fixed z-[70] overflow-hidden rounded-[14px] border border-[#232839] bg-[#12151F] py-1 shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
          style={{ top: box.top, left: box.left, width: box.width }}
          onMouseDown={(event) => event.preventDefault()}
        >
          {suggestions.map((item, index) => (
            <li key={item.key} role="presentation">
              <button
                type="button"
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                data-search-suggestion={item.name}
                onMouseEnter={() => setActive(index)}
                onClick={() => submit(item.name)}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-2 text-left",
                  index === active ? "bg-[#1A1F33]" : "hover:bg-[#1A1F33]",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt="" className="h-10 w-10 shrink-0 object-contain" referrerPolicy="no-referrer" />
                <span className="min-w-0 flex-1 truncate text-sm text-[#EEF0F7]">{item.name}</span>
                <span className="shrink-0 text-sm font-bold text-brand">{formatPrice(item.price)}</span>
              </button>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </div>
  )
}

function toSuggestionItem(listing: Listing) {
  return {
    id: listing.id,
    name: listing.name,
    type: listing.type,
    img: listing.img,
    price: listing.priceTry,
    stattrak: listing.stattrak,
    souvenir: listing.souvenir,
    marketHashName: listing.marketHashName,
  }
}

export type { SearchSuggestion }
