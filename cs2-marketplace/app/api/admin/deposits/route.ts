import { NextResponse } from "next/server"
import { isSession } from "@/lib/api-auth"
import { requireAdmin } from "@/lib/admin-auth"
import { listDepositsNeedingReview } from "@/lib/deposits-store"

export async function GET() {
  const session = await requireAdmin()
  if (!isSession(session)) return session
  const rows = await listDepositsNeedingReview()
  return NextResponse.json({
    deposits: rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      steamId: row.steamId,
      priceAmount: row.priceAmount,
      priceCurrency: row.priceCurrency,
      creditedAmount: row.creditedAmount,
      credited: row.credited,
      status: row.status,
      payCurrency: row.payCurrency,
      payAmount: row.payAmount,
      actuallyPaid: row.actuallyPaid,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    })),
  })
}
