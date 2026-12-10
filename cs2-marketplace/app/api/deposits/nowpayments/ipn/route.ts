import { NextResponse } from "next/server"
import { applyProviderPayment, findDepositByOrderId } from "@/lib/deposits-store"
import {
  getNowpaymentsPayment,
  logDeposit,
  NowpaymentsError,
  nowpaymentsConfig,
  verifyNowpaymentsSignature,
  type ProviderPayment,
} from "@/lib/nowpayments"

export async function POST(req: Request) {
  const cfg = nowpaymentsConfig()
  if (!cfg.ready) return NextResponse.json({ error: "payments_disabled" }, { status: 503 })

  const raw = await req.text()
  if (!raw) return NextResponse.json({ error: "malformed" }, { status: 400 })

  let payload: ProviderPayment & { order_id?: string | null }
  try {
    payload = JSON.parse(raw) as ProviderPayment
  } catch {
    return NextResponse.json({ error: "malformed" }, { status: 400 })
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "malformed" }, { status: 400 })
  }

  const signature = req.headers.get("x-nowpayments-sig")
  if (!verifyNowpaymentsSignature(payload, signature, cfg.ipnSecret)) {
    logDeposit("ipn_rejected", { reason: "signature" })
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const orderId = typeof payload.order_id === "string" ? payload.order_id : ""
  const paymentId = payload.payment_id == null ? "" : String(payload.payment_id)
  if (!orderId || !paymentId) return NextResponse.json({ error: "malformed" }, { status: 400 })

  const deposit = await findDepositByOrderId(orderId)
  if (!deposit) {
    logDeposit("unknown_order", { orderId })
    return NextResponse.json({ ok: true })
  }

  let payment: ProviderPayment | null
  try {
    payment = await getNowpaymentsPayment(paymentId)
  } catch (err) {
    logDeposit("status_recheck_failed", {
      depositId: deposit.id,
      orderId,
      reason: err instanceof NowpaymentsError ? err.code : "error",
    })
    return NextResponse.json({ error: "provider_down" }, { status: 503 })
  }
  if (!payment) {
    logDeposit("status_missing", { depositId: deposit.id, orderId })
    return NextResponse.json({ error: "provider_down" }, { status: 503 })
  }

  const result = await applyProviderPayment(orderId, payment, payload)
  if (result.fxPending) return NextResponse.json({ error: "fx_unavailable" }, { status: 503 })
  return NextResponse.json({ ok: true })
}
