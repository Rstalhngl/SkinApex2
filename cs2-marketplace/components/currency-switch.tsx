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
        className="flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:border-primary"
      >
        <span className="text-primary">{current.symbol}</span>
        {current.code}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 border-border bg-card p-0">
        <div className="border-b border-border p-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder={t("header.currencySearch")}
            className="h-8 w-full rounded-md border border-border bg-input px-2 text-xs text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </div>
        <div className="scrollbar-skinapex max-h-72 overflow-y-auto p-1">
          {options.map((c) => (
            <DropdownMenuItem
              key={c.code}
              onClick={() => setCode(c.code)}
              className={cn(
                "cursor-pointer justify-between text-foreground focus:bg-input focus:text-primary",
                c.code === code && "text-primary",
              )}
            >
              <span className="flex items-center gap-2">
                <span className="w-8 text-xs text-muted-foreground">{c.symbol}</span>
                <span>
                  <span className="font-semibold">{c.code}</span>
                  <span className="ml-2 text-[11px] text-muted-foreground">{c.name}</span>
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