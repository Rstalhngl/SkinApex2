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

const DATA_PATH = path.join(process.cwd(), "data", "deposits.json")

type CreditFn = (steamId: string, usd: number, depositId: string, client?: PoolClient) => Promise<void>

let memory: Map<string, DepositRecord> | null = null
let creditImpl: CreditFn = async (steamId, usd, depositId, client) => {
  if (client) {
    await creditDepositedInTx(client, steamId, usd, depositId)
    return
  }
  const result = await creditWallet(steamId, usd, "deposit", depositId, "USD crypto deposit")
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
    const result = await creditWallet(steamId, usd, "deposit", depositId, "USD crypto deposit")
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
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  }
}

async function readJson(): Promise<DepositRecord[]> {
  try {
    const parsed = JSON.parse(await fs.readFile(DATA_PATH, "utf8")) as { deposits?: DepositRecord[] }
    return Array.isArray(parsed.deposits) ? parsed.deposits : []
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
         pay_currency, pay_amount, actually_paid, status, credited, credited_amount, created_at, updated_at
       ) VALUES ($1,$2,$3,'nowpayments',NULL,$4,'usd',NULL,NULL,NULL,'waiting',FALSE,NULL,$5,$5)`,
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
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, created_at, updated_at, NULL AS raw_last_ipn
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
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, created_at, updated_at, NULL AS raw_last_ipn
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
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, created_at, updated_at, NULL AS raw_last_ipn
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
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, created_at, updated_at, NULL AS raw_last_ipn
       FROM deposits WHERE order_id = $1`,
      [orderId],
    )
    return res.rows[0] ? fromRow(res.rows[0]) : null
  }
  return (await readJson()).find((row) => row.orderId === orderId) ?? null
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
         status = $6, credited = $7, credited_amount = $8, updated_at = $9, raw_last_ipn = $10::jsonb
       WHERE id = $1`,
      [
        row.id,
        row.providerPaymentId,
        row.payCurrency,
        row.payAmount,
        row.actuallyPaid,
        row.status,
        row.credited,
        row.creditedAmount,
        row.updatedAt,
        raw == null ? null : JSON.stringify(raw),
      ],
    )
    return
  }
  if (isDbEnabled()) {
    await query(
      `UPDATE deposits SET
         provider_payment_id = $2, pay_currency = $3, pay_amount = $4, actually_paid = $5,
         status = $6, credited = $7, credited_amount = $8, updated_at = $9, raw_last_ipn = $10::jsonb
       WHERE id = $1`,
      [
        row.id,
        row.providerPaymentId,
        row.payCurrency,
        row.payAmount,
        row.actuallyPaid,
        row.status,
        row.credited,
        row.creditedAmount,
        row.updatedAt,
        raw == null ? null : JSON.stringify(raw),
      ],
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
              pay_currency, pay_amount, actually_paid, status, credited, credited_amount, created_at, updated_at, raw_last_ipn
       FROM deposits WHERE id = $1 FOR UPDATE`,
      [id],
    )
    if (!res.rows[0]) return null
    const next = await fn(fromRow(res.rows[0]), client)
    await writeRecord(client, next, raw)
    return next
  })
}

export async function applyProviderPayment(
  orderId: string,
  payment: ProviderSnapshot,
  rawIpn?: unknown,
): Promise<{ creditedNow: boolean; deposit: DepositRecord | null }> {
  const existing = await findDepositByOrderId(orderId)
  if (!existing) {
    logDeposit("unknown_order", { orderId })
    return { creditedNow: false, deposit: null }
  }
  if (payment.order_id && payment.order_id !== existing.orderId) {
    logDeposit("order_mismatch", { depositId: existing.id, orderId: existing.orderId })
    return { creditedNow: false, deposit: existing }
  }
  let creditedNow = false
  const saved = await mutateDeposit(existing.id, async (row, client) => {
    const plan = planDepositUpdate(row, payment, Date.now())
    if (plan.creditUsd != null && !row.credited) {
      await creditImpl(row.steamId, plan.creditUsd, row.id, client ?? undefined)
      creditedNow = true
      logDeposit("credited", { depositId: row.id, orderId: row.orderId, amountUsd: plan.creditUsd })
      return plan.next
    }
    logDeposit("status", { depositId: row.id, orderId: row.orderId, status: plan.next.status })
    return { ...plan.next, credited: row.credited, creditedAmount: row.creditedAmount }
  }, rawIpn == null ? undefined : stripSecretFields(rawIpn))
  if (creditedNow && saved && !memory) {
    const amount = saved.creditedAmount ?? 0
    await addUserNotification(
      saved.steamId,
      "deposit_credited",
      `Kripto yatırımınız hesabınıza eklendi: ${amount} USD`,
      { emailSubject: `Kripto yatırımınız eklendi: ${amount} USD` },
    ).catch((err) => {
      logDeposit("notify_failed", { depositId: saved.id, orderId: saved.orderId, reason: err instanceof Error ? err.name : "error" })
    })
  }
  return { creditedNow, deposit: saved }
}
