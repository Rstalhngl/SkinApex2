import { NextResponse } from "next/server"
import { isSession, requireSession } from "@/lib/api-auth"
import { isPaymentDepositEnabled } from "@/lib/app-config"

/** Paymentwall / hosted checkout entry — implement pingback + signature verify when keys are set. */
export async function POST(req: Request) {
  const session = await requireSession()
  if (!isSession(session)) return session

  if (!isPaymentDepositEnabled()) {
    return NextResponse.json({ error: "payments_not_configured" }, { status: 503 })
  }

  try {
    const body = await req.json()
    const amount = Number((body as { amountTry?: number }).amountTry)
    if (!Number.isFinite(amount) || amount < 100) {
      return NextResponse.json({ error: "invalid_amount" }, { status: 400 })
    }

    // TODO: build Paymentwall widget URL with project key + user reference (session.steamId)
    return NextResponse.json(
      {
        error: "payment_gateway_pending",
        message: "Configure Paymentwall widget URL generation in this route.",
        amountTry: amount,
        steamId: session.steamId,
      },
      { status: 501 },
    )
  } catch {
    return NextResponse.json({ error: "server_error" }, { status: 500 })
  }
}