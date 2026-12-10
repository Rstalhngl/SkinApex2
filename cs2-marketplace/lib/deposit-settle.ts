export const DEPOSIT_STATUSES = [
  "waiting",
  "confirming",
  "confirmed",
  "sending",
  "finished",
  "failed",
  "expired",
  "refunded",
  "needs_review",
] as const

export type DepositStatus = (typeof DEPOSIT_STATUSES)[number]

export type DepositRecord = {
  id: string
  steamId: string
  orderId: string
  provider: "nowpayments"
  providerPaymentId: string | null
  priceAmount: number
  priceCurrency: "usd"
  payCurrency: string | null
  payAmount: number | null
  actuallyPaid: number | null
  status: DepositStatus
  credited: boolean
  /** Wallet currency (TRY) added to the shopping balance. */
  creditedAmount: number | null
  /** Confirmed USD used for the conversion. Set even when the rate was missing. */
  creditedUsd: number | null
  /** TRY per 1 USD from the live Frankfurter quote. */
  fxRate: number | null
  fxQuotedAt: number | null
  /** Finished payment waiting for a live rate. Not a 1:1 credit. */
  fxPending: boolean
  overCap: boolean
  createdAt: number
  updatedAt: number
}

export type ProviderSnapshot = {
  payment_id?: string | number
  parent_payment_id?: string | number | null
  payment_status?: string
  price_amount?: number
  pay_currency?: string
  pay_amount?: number
  actually_paid?: number
  actually_paid_at_fiat?: number
  order_id?: string | null
}

const OPEN_STATUSES = new Set<DepositStatus>(["waiting", "confirming", "confirmed", "sending"])
const PROGRESS_STATUSES = new Set(["waiting", "confirming", "confirmed", "sending"])

export type AmountCheck = "ok" | "invalid" | "below_minimum" | "above_maximum"

export function validateDepositAmount(
  amount: number,
  limits: { minUsd: number; maxUsd: number; providerMinUsd?: number | null },
): AmountCheck {
  if (!Number.isFinite(amount) || amount <= 0) return "invalid"
  const cents = Math.round(amount * 100)
  if (Math.abs(amount * 100 - cents) > 1e-6) return "invalid"
  const min = Math.max(limits.minUsd, limits.providerMinUsd && limits.providerMinUsd > 0 ? limits.providerMinUsd : 0)
  if (amount < min) return "below_minimum"
  if (amount > limits.maxUsd) return "above_maximum"
  return "ok"
}

function asNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN
  return Number.isFinite(n) ? n : null
}

function roundUsd(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * USD the provider confirms, capped at the order.
 * actually_paid_at_fiat is preferred. The sample IPN leaves it at 0, so a finished
 * payment whose crypto actually_paid covers pay_amount uses the order price instead.
 * Crypto more than 2% above pay_amount is flagged; the credit never exceeds the order.
 */
export function confirmedUsd(payment: ProviderSnapshot, orderUsd: number): { usd: number; over: boolean } | null {
  const fiat = asNumber(payment.actually_paid_at_fiat)
  if (fiat != null && fiat > 0) {
    return { usd: Math.min(roundUsd(fiat), orderUsd), over: fiat > orderUsd + 0.009 }
  }
  const paid = asNumber(payment.actually_paid)
  const expected = asNumber(payment.pay_amount)
  if (paid == null || expected == null || expected <= 0 || paid + 1e-8 < expected) return null
  const price = asNumber(payment.price_amount)
  const basis = price != null && price > 0 ? price : orderUsd
  return { usd: Math.min(roundUsd(basis), orderUsd), over: paid > expected * 1.02 }
}

export function planDepositUpdate(
  row: DepositRecord,
  payment: ProviderSnapshot,
  now: number,
): { next: DepositRecord; creditUsd: number | null } {
  const providerStatus = String(payment.payment_status ?? "").toLowerCase()
  const next: DepositRecord = {
    ...row,
    providerPaymentId: payment.payment_id != null ? String(payment.payment_id) : row.providerPaymentId,
    payCurrency: typeof payment.pay_currency === "string" ? payment.pay_currency : row.payCurrency,
    payAmount: asNumber(payment.pay_amount) ?? row.payAmount,
    actuallyPaid: asNumber(payment.actually_paid) ?? row.actuallyPaid,
    updatedAt: now,
  }

  if (row.credited && PROGRESS_STATUSES.has(providerStatus)) {
    return { next: { ...next, status: row.status, credited: true, creditedAmount: row.creditedAmount }, creditUsd: null }
  }

  if (providerStatus === "partially_paid") {
    return { next: { ...next, status: "needs_review", credited: row.credited, creditedAmount: row.creditedAmount }, creditUsd: null }
  }

  if (providerStatus === "failed" || providerStatus === "expired") {
    return {
      next: {
        ...next,
        status: row.credited ? "needs_review" : providerStatus,
        credited: row.credited,
        creditedAmount: row.creditedAmount,
      },
      creditUsd: null,
    }
  }

  if (providerStatus === "refunded") {
    return {
      next: {
        ...next,
        status: row.credited ? "needs_review" : "refunded",
        credited: row.credited,
        creditedAmount: row.creditedAmount,
      },
      creditUsd: null,
    }
  }

  if (PROGRESS_STATUSES.has(providerStatus)) {
    const status = providerStatus as DepositStatus
    return { next: { ...next, status, credited: row.credited, creditedAmount: row.creditedAmount }, creditUsd: null }
  }

  if (providerStatus === "finished") {
    const received = confirmedUsd(payment, row.priceAmount)
    if (!received || received.usd <= 0) {
      return { next: { ...next, status: "needs_review", credited: row.credited, creditedAmount: row.creditedAmount }, creditUsd: null }
    }
    if (row.credited) {
      return {
        next: {
          ...next,
          status: received.over ? "needs_review" : row.status,
          credited: true,
          creditedAmount: row.creditedAmount,
        },
        creditUsd: null,
      }
    }
    return {
      next: {
        ...next,
        status: received.over ? "needs_review" : "finished",
        credited: false,
        creditedAmount: row.creditedAmount,
        overCap: received.over || row.overCap,
      },
      creditUsd: received.usd,
    }
  }

  return { next: { ...next, status: "needs_review", credited: row.credited, creditedAmount: row.creditedAmount }, creditUsd: null }
}

export function isOpenDeposit(status: DepositStatus): boolean {
  return OPEN_STATUSES.has(status)
}

export type DepositUiStatus = "waiting" | "confirming" | "credited" | "expired" | "failed" | "needs_support"

export function depositUiStatus(row: Pick<DepositRecord, "status" | "credited">): DepositUiStatus {
  if (row.status === "needs_review" || row.status === "refunded") return "needs_support"
  if (row.credited) return "credited"
  if (row.status === "expired") return "expired"
  if (row.status === "failed") return "failed"
  if (row.status === "confirming" || row.status === "confirmed" || row.status === "sending" || row.status === "finished") {
    return "confirming"
  }
  return "waiting"
}
