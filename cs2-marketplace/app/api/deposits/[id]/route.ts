import { NextResponse } from "next/server"
import { isSession, requireSession } from "@/lib/api-auth"
import { depositUiStatus, type DepositRecord } from "@/lib/deposit-settle"
import { getDepositForUser, settleFxPending } from "@/lib/deposits-store"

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

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await requireSession()
  if (!isSession(session)) return session
  const { id } = await ctx.params
  const row = await getDepositForUser(id, session.steamId)
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 })
  const settled = row.fxPending ? await settleFxPending(row.id) : row
  return NextResponse.json({ deposit: present(settled ?? row) })
}
