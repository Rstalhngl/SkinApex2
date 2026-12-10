import { randomBytes } from "crypto"
import { promises as fs } from "fs"
import path from "path"
import type { PoolClient } from "pg"
import { isDbEnabled, query, withTransaction } from "@/lib/db"
import { withStoreLock } from "@/lib/data-lock"
import { creditDepositedInTx, creditWallet } from "@/lib/wallet-store"
import { addUserNotification } from "@/lib/notifications-store"
import {
  isOpenDeposit,
  planDepositUpdate,
  type DepositRecord,
  type DepositStatus,
  type ProviderSnapshot,
} from "@/lib/deposit-settle"
import { logDeposit, stripSecretFields } from "@/lib/nowpayments"
import { quoteTryForUsd } from "@/lib/fx-rate"

const DATA_PATH = path.join(process.cwd(), "data", "deposits.json")

type CreditFn = (steamId: string, usd: number, depositId: string, client?: PoolClient) => Promise<void>

let memory: Map<string, DepositRecord> | null = null
let creditImpl: CreditFn = async (steamId, usd, depositId, client) => {
  if (client) {
    await creditDepositedInTx(client, steamId, usd, depositId)
    return
  }
  const result = await creditWallet(steamId, usd, "deposit", depositId, "Crypto deposit")
  if (!result.ok) throw new Error("credit_failed")
}

export function useMemoryDepositStore(): Map<string, DepositRecord> {
  if (process.env.NODE_ENV === "production") throw new Error("memory deposit store is not available in production")
  memory = new Map()
  return memory
}

export function setDepositCreditForTests(fn: CreditFn | null): void {
  if (process.env.NODE_ENV === "production") throw new Error("deposit test hook is not available in production")
  creditImpl = fn ?? (async (steamId, usd, depositId, client) => {
    if (client) {
      await creditDepositedInTx(client, steamId, usd, depositId)
      return
    }
    const result = await creditWallet(steamId, usd, "deposit", depositId, "Crypto deposit")
    if (!result.ok) throw new Error("credit_failed")
  })
}

function newToken(prefix: string): string {
  return `${prefix}_${randomBytes(16).toString("hex")}`
}

type DepositRow = {
  id: string
  steam_id: string
  order_id: string
  provider: string
  provider_payment_id: string | null
  price_amount: string
  price_currency: string
  pay_currency: string | null
  pay_amount: string | null
  actually_paid: string | null
  status: DepositStatus
  credited: boolean
  credited_amount: string | null
  credited_usd: string | null
  fx_rate: string | null
  fx_quoted_at: string | null
  fx_pending: boolean
  over_cap: boolean
  created_at: string
  updated_at: string
  raw_last_ipn: unknown
}

function fromRow(row: DepositRow): DepositRecord {
  return {
    id: row.id,
    steamId: row.steam_id,
    orderId: row.order_id,
    provider: "nowpayments",
    providerPaymentId: row.provider_payment_id,
    priceAmount: Number(row.price_amount),
    priceCurrency: "usd",
    payCurrency: row.pay_currency,
    payAmount: row.pay_amount == null ? null : Number(row.pay_amount),
    actuallyPaid: row.actually_paid == null ? null : Number(row.actually_paid),
    status: row.status,
    credited: row.credited,
    creditedAmount: row.credited_amount == null ? null : Number(row.credited_amount),
    creditedUsd: row.credited_usd == null ? null : Number(row.credited_usd),
    fxRate: row.fx_rate == null ? null : Number(row.fx_rate),
    fxQuotedAt: row.fx_quoted_at == null ? null : Number(row.fx_quoted_at),
    fxPending: Boolean(row.fx_pending),
    overCap: Boolean(row.over_cap),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }
}

function complete(row: DepositRecord): DepositRecord {
  return {
    ...row,
    creditedUsd: row.creditedUsd ?? null,
    fxRate: row.fxRate ?? null,
    fxQuotedAt: row.fxQuotedAt ?? null,
    fxPending: row.fxPending ?? false,
    overCap: row.overCap ?? false,
  }
}

async function readJson(): Promise<DepositRecord[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(DATA_PATH, "utf8")) as { deposits?: DepositRecord[] }
    return Array.isArray(parsed.deposits) ? parsed.deposits.map(complete) : []
  } catch {
    return []
  }
}

async function writeJson(deposits: DepositRecord[]): Promise<void> {
  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true })
  await fs.writeFile(DATA_PATH, JSON.stringify({ deposits }, null, 2), "utf8")
}

export async function insertDeposit(steamId: string, priceAmount: number): Promise<DepositRecord> {
  const now = Date.now()
  const record: DepositRecord = {
    id: newToken("dep"),
    steamId,
    orderId: newToken("ord"),
    provider: "nowpayments",
    providerPaymentId: null,
    priceAmount,
    priceCurrency: "usd",
    payCurrency: null,
    payAmount: null,
    actuallyPaid: null,
    status: "waiting",
    credited: false,
    creditedAmount: null,
    creditedUsd: null,
    fxRate: null,
    fxQuotedAt: null,
    fxPending: false,
    overCap: false,
    createdAt: now,
    updatedAt: now,
  }
  if (memory) {
    memory.set(record.id, record)
    return record
  }
  if (isDbEnabled()) {
    await query(
      `INSERT INTO deposits (
         id, steam_id, order_id, provider, provider_payment_id, price_amount, price_currency,
         pay_currency, pay_amount, actually_paid, status, credited, credited_amount, credited_usd,
         fx_rate, fx_quoted_at, fx_pending, over_cap, created_at, updated_at
       ) VALUES ($1,$2,$3,'nowpayments',NULL,$4,'usd',NULL,NULL,NULL,'waiting',FALSE,NULL,NULL,NULL,NULL,FALSE,FALSE,$5,$5)`,
      [record.id, record.steamId, record.orderId, record.priceAmount, record.createdAt],
    )
    return record
  }
  const all = await readJson()
  all.unshift(record)
  await writeJson(all)
  return record
}

export async function markDepositFailed(id: string): Promise<void> {
  await mutateDeposit(id, async (row) => ({ ...row, status: row.credited ? row.status : "failed", updatedAt: Date.now() }))
}

export async function countOpenDeposits(steamId: string): Promise<number> {
  const rows = await listDepositsForUser(steamId)
  return rows.filter((row) => isOpenDeposit(row.status)).length
}

export async function latestDepositAt(steamId: string): Promise<number | null> {
  const rows = await listDepositsForUser(steamId)
  return rows.reduce<number | null>((latest, row) => (latest == null || row.createdAt > latest ? row.createdAt : latest), null)
}

export async function listDepositsForUser(steamId: string): Promise<DepositRecord[]> {
  if (memory) return [...memory.values()].filter((row) => row.steamId === steamId).sort((a, b) => b.createdAt - a.createdAt)
  if (isDbEnabled()) {
    const res = await query<DepositRow>(
      `SELECT id, steam_id, order_id, provider, provider_payment_id, price_amount, price_currency,
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, credited_usd, fx_rate, fx_quoted_at, fx_pending, over_cap, created_at, updated_at, NULL AS raw_last_ipn
       FROM deposits WHERE steam_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [steamId],
    )
    return res.rows.map(fromRow)
  }
  return (await readJson()).filter((row) => row.steamId === steamId).sort((a, b) => b.createdAt - a.createdAt)
}

export async function getDepositForUser(id: string, steamId: string): Promise<DepositRecord | null> {
  const row = await getDeposit(id)
  if (!row || row.steamId !== steamId) return null
  return row
}

export async function listDepositsNeedingReview(): Promise<DepositRecord[]> {
  if (memory) return [...memory.values()].filter((row) => row.status === "needs_review")
  if (isDbEnabled()) {
    const res = await query<DepositRow>(
      `SELECT id, steam_id, order_id, provider, provider_payment_id, price_amount, price_currency,
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, credited_usd, fx_rate, fx_quoted_at, fx_pending, over_cap, created_at, updated_at, NULL AS raw_last_ipn
       FROM deposits WHERE status = 'needs_review' ORDER BY updated_at DESC LIMIT 100`,
    )
    return res.rows.map(fromRow)
  }
  return (await readJson()).filter((row) => row.status === "needs_review")
}

async function getDeposit(id: string): Promise<DepositRecord | null> {
  if (memory) return memory.get(id) ?? null
  if (isDbEnabled()) {
    const res = await query<DepositRow>(
      `SELECT id, steam_id, order_id, provider, provider_payment_id, price_amount, price_currency,
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, credited_usd, fx_rate, fx_quoted_at, fx_pending, over_cap, created_at, updated_at, NULL AS raw_last_ipn
       FROM deposits WHERE id = $1`,
      [id],
    )
    return res.rows[0] ? fromRow(res.rows[0]) : null
  }
  return (await readJson()).find((row) => row.id === id) ?? null
}

export async function findDepositByOrderId(orderId: string): Promise<DepositRecord | null> {
  if (memory) return [...memory.values()].find((row) => row.orderId === orderId) ?? null
  if (isDbEnabled()) {
    const res = await query<DepositRow>(
      `SELECT id, steam_id, order_id, provider, provider_payment_id, price_amount, price_currency,
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, credited_usd, fx_rate, fx_quoted_at, fx_pending, over_cap, created_at, updated_at, NULL AS raw_last_ipn
       FROM deposits WHERE order_id = $1`,
      [orderId],
    )
    return res.rows[0] ? fromRow(res.rows[0]) : null
  }
  return (await readJson()).find((row) => row.orderId === orderId) ?? null
}

function depositParams(row: DepositRecord, raw: unknown): unknown[] {
  return [
    row.id,
    row.providerPaymentId,
    row.payCurrency,
    row.payAmount,
    row.actuallyPaid,
    row.status,
    row.credited,
    row.creditedAmount,
    row.creditedUsd,
    row.fxRate,
    row.fxQuotedAt,
    row.fxPending,
    row.overCap,
    row.updatedAt,
    raw == null ? null : JSON.stringify(raw),
  ]
}

async function writeRecord(client: PoolClient | null, row: DepositRecord, raw: unknown): Promise<void> {
  if (memory) {
    memory.set(row.id, row)
    return
  }
  if (client) {
    await client.query(
      `UPDATE deposits SET
         provider_payment_id = $2, pay_currency = $3, pay_amount = $4, actually_paid = $5,
         status = $6, credited = $7, credited_amount = $8, credited_usd = $9, fx_rate = $10,
         fx_quoted_at = $11, fx_pending = $12, over_cap = $13, updated_at = $14, raw_last_ipn = $15::jsonb
       WHERE id = $1`,
      depositParams(row, raw),
    )
    return
  }
  if (isDbEnabled()) {
    await query(
      `UPDATE deposits SET
         provider_payment_id = $2, pay_currency = $3, pay_amount = $4, actually_paid = $5,
         status = $6, credited = $7, credited_amount = $8, credited_usd = $9, fx_rate = $10,
         fx_quoted_at = $11, fx_pending = $12, over_cap = $13, updated_at = $14, raw_last_ipn = $15::jsonb
       WHERE id = $1`,
      depositParams(row, raw),
    )
    return
  }
  const all = await readJson()
  const index = all.findIndex((item) => item.id === row.id)
  if (index >= 0) all[index] = row
  await writeJson(all)
}

async function mutateDeposit(
  id: string,
  fn: (row: DepositRecord, client: PoolClient | null) => Promise<DepositRecord>,
  raw?: unknown,
): Promise<DepositRecord | null> {
  if (memory || !isDbEnabled()) {
    return withStoreLock(`deposit:${id}`, async () => {
      const current = memory ? memory.get(id) ?? null : (await readJson()).find((row) => row.id === id) ?? null
      if (!current) return null
      const next = await fn(current, null)
      await writeRecord(null, next, raw)
      return next
    })
  }
  return withTransaction(async (client) => {
    const res = await client.query<DepositRow>(
      `SELECT id, steam_id, order_id, provider, provider_payment_id, price_amount, price_currency,
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, credited_usd, fx_rate, fx_quoted_at, fx_pending, over_cap, created_at, updated_at, raw_last_ipn
       FROM deposits WHERE id = $1 FOR UPDATE`,
      [id],
    )
    if (!res.rows[0]) return null
    const next = await fn(fromRow(res.rows[0]), client)
    await writeRecord(client, next, raw)
    return next
  })
}

function notifyCredited(saved: DepositRecord): void {
  if (memory) return
  const amount = saved.creditedAmount ?? 0
  void addUserNotification(
    saved.steamId,
    "deposit_credited",
    `Kripto yatırımınız hesabınıza eklendi: ${amount} TRY`,
    { emailSubject: `Kripto yatırımınız eklendi: ${amount} TRY` },
  ).catch((err) => {
    logDeposit("notify_failed", { depositId: saved.id, orderId: saved.orderId, reason: err instanceof Error ? err.name : "error" })
  })
}

export async function applyProviderPayment(
  orderId: string,
  payment: ProviderSnapshot,
  rawIpn?: unknown,
): Promise<{ creditedNow: boolean; fxPending: boolean; deposit: DepositRecord | null }> {
  const existing = await findDepositByOrderId(orderId)
  if (!existing) {
    logDeposit("unknown_order", { orderId })
    return { creditedNow: false, fxPending: false, deposit: null }
  }
  if (payment.order_id && payment.order_id !== existing.orderId) {
    logDeposit("order_mismatch", { depositId: existing.id, orderId: existing.orderId })
    return { creditedNow: false, fxPending: false, deposit: existing }
  }
  const preview = planDepositUpdate(existing, payment, Date.now())
  const quote = preview.creditUsd != null && !existing.credited ? await quoteTryForUsd(preview.creditUsd) : null
  let creditedNow = false
  let fxPending = false
  const saved = await mutateDeposit(existing.id, async (row, client) => {
    const plan = planDepositUpdate(row, payment, Date.now())
    if (plan.creditUsd != null && !row.credited) {
      const quoted = quote && plan.creditUsd === preview.creditUsd ? quote : null
      if (!quoted) {
        fxPending = true
        logDeposit("fx_unavailable", { depositId: row.id, orderId: row.orderId })
        return {
          ...plan.next,
          status: "needs_review",
          credited: false,
          creditedAmount: null,
          creditedUsd: plan.creditUsd,
          fxRate: null,
          fxQuotedAt: null,
          fxPending: true,
          overCap: plan.next.status === "needs_review" || row.overCap,
        }
      }
      await creditImpl(row.steamId, quoted.tryAmount, row.id, client ?? undefined)
      creditedNow = true
      logDeposit("credited", { depositId: row.id, orderId: row.orderId, amountTry: quoted.tryAmount, usd: plan.creditUsd })
      return {
        ...plan.next,
        credited: true,
        creditedAmount: quoted.tryAmount,
        creditedUsd: plan.creditUsd,
        fxRate: quoted.tryPerUsd,
        fxQuotedAt: quoted.quotedAt,
        fxPending: false,
        overCap: plan.next.status === "needs_review",
      }
    }
    logDeposit("status", { depositId: row.id, orderId: row.orderId, status: plan.next.status })
    return { ...plan.next, credited: row.credited, creditedAmount: row.creditedAmount }
  }, rawIpn == null ? undefined : stripSecretFields(rawIpn))
  if (creditedNow && saved) notifyCredited(saved)
  return { creditedNow, fxPending: fxPending && !creditedNow, deposit: saved }
}

/** Second chance for a finished payment that was held because the rate was missing. */
export async function settleFxPending(id: string): Promise<DepositRecord | null> {
  const existing = await getDeposit(id)
  if (!existing || !existing.fxPending || existing.credited || existing.creditedUsd == null) return existing
  const quote = await quoteTryForUsd(existing.creditedUsd)
  if (!quote) return existing
  let creditedNow = false
  const saved = await mutateDeposit(existing.id, async (row, client) => {
    if (!row.fxPending || row.credited || row.creditedUsd == null || row.creditedUsd !== existing.creditedUsd) return row
    await creditImpl(row.steamId, quote.tryAmount, row.id, client ?? undefined)
    creditedNow = true
    logDeposit("credited", { depositId: row.id, orderId: row.orderId, amountTry: quote.tryAmount, usd: row.creditedUsd })
    return {
      ...row,
      status: row.overCap ? "needs_review" : "finished",
      credited: true,
      creditedAmount: quote.tryAmount,
      fxRate: quote.tryPerUsd,
      fxQuotedAt: quote.quotedAt,
      fxPending: false,
      updatedAt: Date.now(),
    }
  })
  if (creditedNow && saved) notifyCredited(saved)
  return saved
}
