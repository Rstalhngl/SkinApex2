import { NextResponse } from "next/server"

let cached: { rates: Record<string, number>; rate: number; ts: number } | null = null
const CACHE_MS = 60 * 60 * 1000
const FALLBACK_USD_TRY = 45.96

export async function GET() {
  if (cached && Date.now() - cached.ts < CACHE_MS) {
    return NextResponse.json({ rate: cached.rate, rates: cached.rates, base: "TRY", source: "cache" })
  }

  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?from=TRY", {
      next: { revalidate: 3600 },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const rates = { TRY: 1, ...(data?.rates ?? {}) } as Record<string, number>
    if (!rates.USD) throw new Error("invalid rates")
    const rate = 1 / rates.USD
    cached = { rates, rate, ts: Date.now() }
    return NextResponse.json({ rate, rates, base: "TRY", source: "live" })
  } catch {
    return NextResponse.json({
      rate: FALLBACK_USD_TRY,
      rates: { TRY: 1, USD: 1 / FALLBACK_USD_TRY, EUR: 1 / (FALLBACK_USD_TRY * 1.08) },
      base: "TRY",
      source: "fallback",
    })
  }
}