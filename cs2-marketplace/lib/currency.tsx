"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { CURRENCIES, CURRENCY_STORAGE_KEY } from "@/lib/currencies"
import { setDisplayFx } from "@/lib/display-fx"

type Rates = Record<string, number>

interface CurrencyContextValue {
  code: string
  setCode: (code: string) => void
  rates: Rates
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null)

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [code, setCodeState] = useState("TRY")
  const [rates, setRates] = useState<Rates>({ TRY: 1 })

  useEffect(() => {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY)
    if (stored && CURRENCIES.some((c) => c.code === stored)) setCodeState(stored)
  }, [])

  useEffect(() => {
    let cancelled = false
    const load = () => {
      fetch("/api/exchange-rate")
        .then((r) => r.json())
        .then((data: { rates?: Rates }) => {
          if (cancelled || !data.rates) return
          setRates({ TRY: 1, ...data.rates })
        })
        .catch(() => {})
    }
    load()
    const timer = setInterval(load, 60 * 60 * 1000)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [])

  const setCode = useCallback((next: string) => {
    if (!CURRENCIES.some((c) => c.code === next)) return
    setCodeState(next)
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, next)
  }, [])

  setDisplayFx(code, rates)

  const value = useMemo(() => ({ code, setCode, rates }), [code, setCode, rates])
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error("useCurrency must be used within CurrencyProvider")
  return ctx
}