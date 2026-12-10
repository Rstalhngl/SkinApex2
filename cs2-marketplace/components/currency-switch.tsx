"use client"

import { useMemo, useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { CURRENCIES } from "@/lib/currencies"
import { useCurrency } from "@/lib/currency"
import { useI18n } from "@/lib/i18n"
import { headerPanelClass, headerRowActiveClass, headerRowClass } from "@/components/header-panel"
import { cn } from "@/lib/utils"

export function CurrencySwitch() {
  const { t } = useI18n()
  const { code, setCode, rates } = useCurrency()
  const [query, setQuery] = useState("")
  const current = CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0]

  const options = useMemo(() => {
    const q = query.trim().toLowerCase()
    return CURRENCIES.filter((c) => c.code === "TRY" || rates[c.code]).filter((c) => {
      if (!q) return true
      return c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    })
  }, [query, rates])

  return (
    <DropdownMenu onOpenChange={(open) => { if (!open) setQuery("") }}>
      <DropdownMenuTrigger
        aria-label={t("header.currency")}
        className="hidden min-h-11 items-center gap-1 rounded-[12px] border border-[#232839] bg-[#12151F] px-3 text-xs font-semibold text-[#EEF0F7] md:flex"
      >
        <span className="text-brand">{current.symbol}</span>
        {current.code}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={cn(headerPanelClass, "w-64 p-0")}>
        <div className="border-b border-[#232839] p-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder={t("header.currencySearch")}
            className="h-8 w-full rounded-[10px] border border-[#232839] bg-[#0B0D14] px-2 text-xs text-[#EEF0F7] outline-none placeholder:text-[#9AA1B5] focus:border-brand focus:ring-1 focus:ring-brand"
          />
        </div>
        <div className="scrollbar-skinapex max-h-72 overflow-y-auto p-1.5">
          {options.map((c) => (
            <DropdownMenuItem
              key={c.code}
              onClick={() => setCode(c.code)}
              className={cn(headerRowClass, "justify-between", c.code === code && headerRowActiveClass)}
            >
              <span className="flex items-center gap-2">
                <span className="w-8 text-xs text-[#9AA1B5]">{c.symbol}</span>
                <span>
                  <span className="font-semibold">{c.code}</span>
                  <span className="ml-2 text-[11px] text-[#9AA1B5]">{c.name}</span>
                </span>
              </span>
              {c.code === code && <Check className="h-3.5 w-3.5" />}
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}