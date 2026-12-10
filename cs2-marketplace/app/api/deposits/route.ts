import { NextResponse } from "next/server"
import { isSession, requireSession } from "@/lib/api-auth"
import { depositUiStatus, validateDepositAmount, type DepositRecord } from "@/lib/deposit-settle"
import {
  countOpenDeposits,
  insertDeposit,
  latestDepositAt,
  listDepositsForUser,
  markDepositFailed,
  settleFxPending,
} from "@/lib/deposits-store"
import {
  createNowpaymentsInvoice,
  logDeposit,
  NowpaymentsError,
  nowpaymentsApiUp,
  nowpaymentsConfig,
  nowpaymentsFiatMinimumUsd,
} from "@/lib/nowpayments"

function siteBase(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL ?? "").trim().replace(/\/$/, "")
}

function originAllowed(req: Request): boolean {
  const origin = req.headers.get("origin")
  if (!origin) return true
  const allowed = new Set<string>()
  const base = siteBase()
  if (base) allowed.add(base)
  for (const part of (process.env.ALLOWED_AUTH_ORIGINS ?? "").split(",")) {
    const value = part.trim().replace(/\/$/, "")
    if (value) allowed.add(value)
  }
  if (process.env.NODE_ENV !== "production") {
    allowed.add("http://localhost:3000")
    allowed.add("http://127.0.0.1:3000")
    allowed.add("http://127.0.0.1:3456")
  }
  return allowed.has(origin.replace(/\/$/, ""))
}

function present(row: DepositRecord) {
  return {
    id: row.id,
    priceAmount: row.priceAmount,
    priceCurrency: row.priceCurrency,
    creditedAmount: row.creditedAmount,
    creditedUsd: row.creditedUsd,
    fxRate: row.fxRate,
    fxPending: row.fxPending,
    status: row.fxPending && !row.credited ? "confirming" : depositUiStatus(row),
    createdAt: row.createdAt,
  }
}

export async function GET() {
  const session = await requireSession()
  if (!isSession(session)) return session
  const rows = await listDepositsForUser(session.steamId)
  const settled = await Promise.all(rows.map(async (row) => {
    if (!row.fxPending) return row
    return (await settleFxPending(row.id)) ?? row
  }))
  return NextResponse.json({ deposits: settled.map(present) })
}

export async function POST(req: Request) {
  const session = await requireSession()
  if (!isSession(session)) return session
  if (!originAllowed(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 })

  const cfg = nowpaymentsConfig()
  if (!cfg.ready) return NextResponse.json({ error: "payments_disabled" }, { status: 503 })

  const base = siteBase()
  if (!base) return NextResponse.json({ error: "provider_down" }, { status: 502 })

  let amount = NaN
  try {
    const body = await req.json() as { amountUsd?: unknown }
    amount = typeof body.amountUsd === "number" ? body.amountUsd : Number(body.amountUsd)
  } catch {
    return NextResponse.json({ error: "invalid_amount" }, { status: 400 })
  }

  const local = validateDepositAmount(amount, { minUsd: cfg.minUsd, maxUsd: cfg.maxUsd })
  if (local !== "ok") return NextResponse.json({ error: local === "invalid" ? "invalid_amount" : local }, { status: 400 })

  const up = await nowpaymentsApiUp()
  if (!up) return NextResponse.json({ error: "provider_down" }, { status: 502 })
  const providerMin = await nowpaymentsFiatMinimumUsd()
  const check = validateDepositAmount(amount, { minUsd: cfg.minUsd, maxUsd: cfg.maxUsd, providerMinUsd: providerMin })
  if (check !== "ok") return NextResponse.json({ error: check === "invalid" ? "invalid_amount" : check }, { status: 400 })

  const open = await countOpenDeposits(session.steamId)
  if (open >= cfg.maxPending) return NextResponse.json({ error: "too_many_pending" }, { status: 429 })
  const latest = await latestDepositAt(session.steamId)
  if (latest != null && Date.now() - latest < cfg.cooldownMs) {
    return NextResponse.json({ error: "cooldown" }, { status: 429 })
  }

  const deposit = await insertDeposit(session.steamId, Math.round(amount * 100) / 100)
  logDeposit("created", { depositId: deposit.id, orderId: deposit.orderId, amountUsd: deposit.priceAmount })
  try {
    const invoice = await createNowpaymentsInvoice({
      priceAmount: deposit.priceAmount,
      orderId: deposit.orderId,
      ipnCallbackUrl: `${base}/api/deposits/nowpayments/ipn`,
      successUrl: `${base}/?deposit=success`,
      cancelUrl: `${base}/?deposit=cancel`,
    })
    return NextResponse.json({ ...present(deposit), invoiceUrl: invoice.invoiceUrl })
  } catch (err) {
    await markDepositFailed(deposit.id).catch(() => {})
    logDeposit("create_failed", { depositId: deposit.id, orderId: deposit.orderId, reason: err instanceof NowpaymentsError ? err.code : "error" })
    return NextResponse.json({ error: "provider_down" }, { status: 502 })
  }
}
