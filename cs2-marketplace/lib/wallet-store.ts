import { promises as fs } from "fs"
import path from "path"
import type { PoolClient } from "pg"
import { withStoreLock } from "@/lib/data-lock"
import { bumpCounter, isDbEnabled, query } from "@/lib/db"

const DATA_DIR = path.join(process.cwd(), "data")
const DATA_PATH = path.join(DATA_DIR, "wallets.json")

export type WalletTxType =
  | "deposit"
  | "withdraw"
  | "purchase"
  | "refund"
  | "sale_payout"
  | "offer_purchase"

export interface WalletTransaction {
  id: string
  steamId: string
  type: WalletTxType
  amount: number
  balanceAfter: number
  refId?: string
  note?: string
  createdAt: number
}

export interface WalletBalances {
  balance: number
  deposited: number
  withdrawable: number
}

interface WalletEntry {
  balance: number
  depositedBalance: number
  withdrawableBalance: number
}

interface WalletStore {
  wallets: Record<string, WalletEntry>
  transactions: WalletTransaction[]
  nextTxId: number
}

const EMPTY: WalletStore = { wallets: {}, transactions: [], nextTxId: 1 }

function roundTry(v: number): number {
  return Math.round(v * 100) / 100
}

function normalizeEntry(entry?: Partial<WalletEntry>): WalletEntry {
  const balance = roundTry(entry?.balance ?? 0)
  let deposited = roundTry(entry?.depositedBalance ?? balance)
  let withdrawable = roundTry(entry?.withdrawableBalance ?? 0)
  if (deposited + withdrawable !== balance) {
    deposited = roundTry(Math.max(0, balance - withdrawable))
  }
  return { balance, depositedBalance: deposited, withdrawableBalance: withdrawable }
}

async function readStoreJsonUnsafe(): Promise<WalletStore> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf-8")
    const parsed = JSON.parse(raw) as WalletStore
    const wallets: Record<string, WalletEntry> = {}
    for (const [id, w] of Object.entries(parsed.wallets ?? {})) {
      wallets[id] = normalizeEntry(w as WalletEntry)
    }
    return {
      wallets,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      nextTxId: typeof parsed.nextTxId === "number" ? parsed.nextTxId : 1,
    }
  } catch {
    return { ...EMPTY }
  }
}

async function readStoreJson(): Promise<WalletStore> {
  return withStoreLock("wallets", readStoreJsonUnsafe)
}

async function writeStoreJson(store: WalletStore): Promise<void> {
  await withStoreLock("wallets", async () => {
    await fs.mkdir(DATA_DIR, { recursive: true })
    await fs.writeFile(DATA_PATH, JSON.stringify(store, null, 2), "utf-8")
  })
}

function ensureWallet(store: WalletStore, steamId: string): WalletEntry {
  if (!store.wallets[steamId]) {
    store.wallets[steamId] = { balance: 0, depositedBalance: 0, withdrawableBalance: 0 }
  }
  return store.wallets[steamId]
}

async function ensureWalletPg(steamId: string): Promise<void> {
  await query(
    `INSERT INTO wallets (steam_id, balance, deposited_balance, withdrawable_balance)
     VALUES ($1, 0, 0, 0) ON CONFLICT DO NOTHING`,
    [steamId],
  )
}

async function getWalletRowPg(steamId: string): Promise<WalletEntry> {
  await ensureWalletPg(steamId)
  const res = await query<{
    balance: string
    deposited_balance: string
    withdrawable_balance: string
  }>(
    `SELECT balance, deposited_balance, withdrawable_balance FROM wallets WHERE steam_id = $1`,
    [steamId],
  )
  return normalizeEntry({
    balance: Number(res.rows[0]?.balance ?? 0),
    depositedBalance: Number(res.rows[0]?.deposited_balance ?? 0),
    withdrawableBalance: Number(res.rows[0]?.withdrawable_balance ?? 0),
  })
}

async function insertTxPg(
  steamId: string,
  type: WalletTxType,
  amount: number,
  balanceAfter: number,
  refId?: string,
  note?: string,
): Promise<void> {
  const num = await bumpCounter("wallet_tx_id")
  await query(
    `INSERT INTO wallet_transactions
      (id, steam_id, type, amount, balance_after, ref_id, note, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [`tx-${num}`, steamId, type, amount, balanceAfter, refId ?? null, note ?? null, Date.now()],
  )
}

function creditPoolForType(type: WalletTxType): "deposited" | "withdrawable" {
  if (type === "sale_payout") return "withdrawable"
  return "deposited"
}

export async function getWalletBalances(steamId: string): Promise<WalletBalances> {
  if (isDbEnabled()) {
    const row = await getWalletRowPg(steamId)
    return {
      balance: row.balance,
      deposited: row.depositedBalance,
      withdrawable: row.withdrawableBalance,
    }
  }
  const store = await readStoreJson()
  const row = normalizeEntry(store.wallets[steamId])
  return {
    balance: row.balance,
    deposited: row.depositedBalance,
    withdrawable: row.withdrawableBalance,
  }
}

export async function hasWalletTransaction(
  steamId: string,
  type: WalletTxType,
  refId: string,
): Promise<boolean> {
  if (isDbEnabled()) {
    const res = await query<{ one: number }>(
      `SELECT 1 AS one FROM wallet_transactions
       WHERE steam_id = $1 AND type = $2 AND ref_id = $3 LIMIT 1`,
      [steamId, type, refId],
    )
    return res.rows.length > 0
  }
  const store = await readStoreJson()
  return store.transactions.some(
    (tx) => tx.steamId === steamId && tx.type === type && tx.refId === refId,
  )
}

export async function getWalletBalance(steamId: string): Promise<number> {
  const b = await getWalletBalances(steamId)
  return b.balance
}

export async function creditWallet(
  steamId: string,
  amount: number,
  type: WalletTxType,
  refId?: string,
  note?: string,
): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  if (amount <= 0) return { ok: false, error: "invalid_amount" }
  const pool = creditPoolForType(type)

  if (isDbEnabled()) {
    await ensureWalletPg(steamId)
    const col = pool === "withdrawable" ? "withdrawable_balance" : "deposited_balance"
    const res = await query<{ balance: string }>(
      `UPDATE wallets SET
         balance = ROUND(balance + $2, 2),
         ${col} = ROUND(${col} + $2, 2)
       WHERE steam_id = $1 RETURNING balance`,
      [steamId, amount],
    )
    const balance = Number(res.rows[0]?.balance ?? 0)
    await insertTxPg(steamId, type, amount, balance, refId, note)
    return { ok: true, balance }
  }

  const store = await readStoreJson()
  const wallet = ensureWallet(store, steamId)
  wallet.balance = roundTry(wallet.balance + amount)
  if (pool === "withdrawable") {
    wallet.withdrawableBalance = roundTry(wallet.withdrawableBalance + amount)
  } else {
    wallet.depositedBalance = roundTry(wallet.depositedBalance + amount)
  }
  store.transactions.unshift({
    id: `tx-${store.nextTxId++}`,
    steamId,
    type,
    amount,
    balanceAfter: wallet.balance,
    refId,
    note,
    createdAt: Date.now(),
  })
  store.transactions = store.transactions.slice(0, 500)
  await writeStoreJson(store)
  return { ok: true, balance: wallet.balance }
}

/** Deduct for purchases: deposited balance first, then withdrawable (AML). */
export async function debitForPurchase(
  steamId: string,
  amount: number,
  type: "purchase" | "offer_purchase",
  refId?: string,
  note?: string,
): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  if (amount <= 0) return { ok: false, error: "invalid_amount" }

  if (isDbEnabled()) {
    await ensureWalletPg(steamId)
    const locked = await query<{
      balance: string
      deposited_balance: string
      withdrawable_balance: string
    }>(
      `SELECT balance, deposited_balance, withdrawable_balance FROM wallets WHERE steam_id = $1 FOR UPDATE`,
      [steamId],
    )
    const row = normalizeEntry({
      balance: Number(locked.rows[0]?.balance ?? 0),
      depositedBalance: Number(locked.rows[0]?.deposited_balance ?? 0),
      withdrawableBalance: Number(locked.rows[0]?.withdrawable_balance ?? 0),
    })
    if (row.balance < amount) return { ok: false, error: "insufficient_balance" }

    const fromDeposited = Math.min(row.depositedBalance, amount)
    const fromWithdrawable = roundTry(amount - fromDeposited)
    const nextDeposited = roundTry(row.depositedBalance - fromDeposited)
    const nextWithdrawable = roundTry(row.withdrawableBalance - fromWithdrawable)
    const nextBalance = roundTry(row.balance - amount)

    await query(
      `UPDATE wallets SET balance = $2, deposited_balance = $3, withdrawable_balance = $4
       WHERE steam_id = $1`,
      [steamId, nextBalance, nextDeposited, nextWithdrawable],
    )
    await insertTxPg(steamId, type, -amount, nextBalance, refId, note)
    return { ok: true, balance: nextBalance }
  }

  const store = await readStoreJson()
  const wallet = ensureWallet(store, steamId)
  if (wallet.balance < amount) return { ok: false, error: "insufficient_balance" }

  const fromDeposited = Math.min(wallet.depositedBalance, amount)
  const fromWithdrawable = roundTry(amount - fromDeposited)
  wallet.depositedBalance = roundTry(wallet.depositedBalance - fromDeposited)
  wallet.withdrawableBalance = roundTry(wallet.withdrawableBalance - fromWithdrawable)
  wallet.balance = roundTry(wallet.balance - amount)

  store.transactions.unshift({
    id: `tx-${store.nextTxId++}`,
    steamId,
    type,
    amount: -amount,
    balanceAfter: wallet.balance,
    refId,
    note,
    createdAt: Date.now(),
  })
  store.transactions = store.transactions.slice(0, 500)
  await writeStoreJson(store)
  return { ok: true, balance: wallet.balance }
}

export async function debitWithdrawableBalance(
  steamId: string,
  amount: number,
  type: WalletTxType,
  refId?: string,
  note?: string,
): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  if (amount <= 0) return { ok: false, error: "invalid_amount" }

  if (isDbEnabled()) {
    await ensureWalletPg(steamId)
    const locked = await query<{ balance: string; withdrawable_balance: string }>(
      `SELECT balance, withdrawable_balance FROM wallets WHERE steam_id = $1 FOR UPDATE`,
      [steamId],
    )
    const withdrawable = Number(locked.rows[0]?.withdrawable_balance ?? 0)
    if (withdrawable < amount) return { ok: false, error: "insufficient_withdrawable" }

    const res = await query<{ balance: string }>(
      `UPDATE wallets SET
         balance = ROUND(balance - $2, 2),
         withdrawable_balance = ROUND(withdrawable_balance - $2, 2)
       WHERE steam_id = $1 AND withdrawable_balance >= $2 RETURNING balance`,
      [steamId, amount],
    )
    if (!res.rows[0]) return { ok: false, error: "insufficient_withdrawable" }
    const balance = Number(res.rows[0].balance)
    await insertTxPg(steamId, type, -amount, balance, refId, note)
    return { ok: true, balance }
  }

  const store = await readStoreJson()
  const wallet = ensureWallet(store, steamId)
  if (wallet.withdrawableBalance < amount) return { ok: false, error: "insufficient_withdrawable" }
  wallet.withdrawableBalance = roundTry(wallet.withdrawableBalance - amount)
  wallet.balance = roundTry(wallet.balance - amount)
  store.transactions.unshift({
    id: `tx-${store.nextTxId++}`,
    steamId,
    type,
    amount: -amount,
    balanceAfter: wallet.balance,
    refId,
    note,
    createdAt: Date.now(),
  })
  store.transactions = store.transactions.slice(0, 500)
  await writeStoreJson(store)
  return { ok: true, balance: wallet.balance }
}

/** @deprecated Use debitForPurchase or debitWithdrawableBalance. */
export async function debitWallet(
  steamId: string,
  amount: number,
  type: WalletTxType,
  refId?: string,
  note?: string,
): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  if (type === "purchase" || type === "offer_purchase") {
    return debitForPurchase(steamId, amount, type, refId, note)
  }
  if (type === "withdraw") {
    return debitWithdrawableBalance(steamId, amount, type, refId, note)
  }
  return { ok: false, error: "unsupported_debit_type" }
}

export async function getWalletTransactions(steamId: string, limit = 20): Promise<WalletTransaction[]> {
  if (isDbEnabled()) {
    const res = await query<{
      id: string
      steam_id: string
      type: WalletTxType
      amount: string
      balance_after: string
      ref_id: string | null
      note: string | null
      created_at: string
    }>(
      `SELECT id, steam_id, type, amount, balance_after, ref_id, note, created_at
       FROM wallet_transactions WHERE steam_id = $1
       ORDER BY created_at DESC LIMIT $2`,
      [steamId, limit],
    )
    return res.rows.map((r) => ({
      id: r.id,
      steamId: r.steam_id,
      type: r.type,
      amount: Number(r.amount),
      balanceAfter: Number(r.balance_after),
      refId: r.ref_id ?? undefined,
      note: r.note ?? undefined,
      createdAt: Number(r.created_at),
    }))
  }
  const store = await readStoreJson()
  return store.transactions.filter((t) => t.steamId === steamId).slice(0, limit)
}

/** Shopping-balance credit inside the caller's transaction. Deposit id is the wallet ref. */
export async function creditDepositedInTx(
  client: PoolClient,
  steamId: string,
  amount: number,
  refId: string,
): Promise<number> {
  if (!(amount > 0)) throw new Error("invalid_amount")
  await client.query(
    `INSERT INTO wallets (steam_id, balance, deposited_balance, withdrawable_balance)
     VALUES ($1, 0, 0, 0) ON CONFLICT DO NOTHING`,
    [steamId],
  )
  const locked = await client.query<{ balance: string }>(
    `SELECT balance FROM wallets WHERE steam_id = $1 FOR UPDATE`,
    [steamId],
  )
  const balance = Math.round((Number(locked.rows[0]?.balance ?? 0) + amount) * 100) / 100
  await client.query(
    `UPDATE wallets SET
       balance = ROUND(balance + $2, 2),
       deposited_balance = ROUND(deposited_balance + $2, 2)
     WHERE steam_id = $1`,
    [steamId, amount],
  )
  await client.query(
    `INSERT INTO wallet_transactions
      (id, steam_id, type, amount, balance_after, ref_id, note, created_at)
     VALUES ($1, $2, 'deposit', $3, $4, $5, $6, $7)`,
    [`tx-dep-${refId}`, steamId, amount, balance, refId, "USD crypto deposit", Date.now()],
  )
  return balance
}
