import { NextResponse } from "next/server"
import { isPaymentDepositEnabled } from "@/lib/app-config"

/** Payment provider pingback — verify signature, then creditWallet(steamId, amount, "deposit", externalId). */
export async function POST(req: Request) {
  if (!isPaymentDepositEnabled()) {
    return NextResponse.json({ error: "payments_not_configured" }, { status: 503 })
  }

  const raw = await req.text().catch(() => "")
  if (!raw) return NextResponse.json({ error: "empty_body" }, { status: 400 })

  // TODO: Paymentwall signature verification with PAYMENTWALL_SECRET_KEY
  console.warn("[payments/webhook] received payload (not processed):", raw.slice(0, 200))
  return NextResponse.json({ error: "webhook_not_implemented" }, { status: 501 })
}