import { NextResponse } from "next/server"
import { DISPLAY_FALLBACK_TRY_PER_USD, getLiveFx } from "@/lib/fx-rate"

export async function GET() {
  const live = await getLiveFx()
  if (live) {
    return NextResponse.json({
      rate: live.tryPerUsd,
      rates: live.rates,
      base: "TRY",
      source: "live",
      quotedAt: live.quotedAt,
    })
  }

  return NextResponse.json({
    rate: DISPLAY_FALLBACK_TRY_PER_USD,
    rates: { TRY: 1, USD: 1 / DISPLAY_FALLBACK_TRY_PER_USD, EUR: 1 / (DISPLAY_FALLBACK_TRY_PER_USD * 1.08) },
    base: "TRY",
    source: "fallback",
  })
}
