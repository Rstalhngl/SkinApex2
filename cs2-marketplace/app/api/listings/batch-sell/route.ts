import { NextResponse } from "next/server"
import { isSession, requireSession } from "@/lib/api-auth"
import { requireCompleteProfile } from "@/lib/profile-gate"
import { completeBatchPurchase } from "@/lib/purchase-service"
import { isValidTradeUrl, tradeUrlMatchesSteamId } from "@/lib/trade-url"
import { updateUserData } from "@/lib/user-store"

export async function POST(req: Request) {
  const session = await requireSession()
  if (!isSession(session)) return session

  const profile = await requireCompleteProfile(session.steamId)
  if (profile instanceof Response) return profile

  try {
    const body = await req.json()
    const { listingIds, tradeUrl, mssAccepted } = body as {
      listingIds?: string[]
      tradeUrl?: string
      mssAccepted?: boolean
    }

    if (!mssAccepted) {
      return NextResponse.json({ error: "mss_not_accepted" }, { status: 400 })
    }

    const buyerTradeUrl = (tradeUrl ?? "").trim()
    if (!Array.isArray(listingIds) || listingIds.length === 0 || !buyerTradeUrl || !isValidTradeUrl(buyerTradeUrl)) {
      return NextResponse.json({ error: "invalid_request" }, { status: 400 })
    }
    if (!tradeUrlMatchesSteamId(buyerTradeUrl, session.steamId)) {
      return NextResponse.json({ error: "trade_url_mismatch" }, { status: 400 })
    }

    await updateUserData(session.steamId, { tradeUrl: buyerTradeUrl })

    const result = await completeBatchPurchase(listingIds, {
      steamId: session.steamId,
      steamName: session.steamName,
      tradeUrl: buyerTradeUrl,
    })

    if (!result.ok) {
      const status = result.error === "insufficient_balance" ? 402 : 400
      return NextResponse.json({ error: result.error }, { status })
    }

    return NextResponse.json({ sales: result.sales, listings: result.listings })
  } catch {
    return NextResponse.json({ error: "server_error" }, { status: 500 })
  }
}
