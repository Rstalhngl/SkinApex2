import { createHmac, timingSafeEqual } from "crypto"

/** Production API host from the current NOWPayments reference. */
export const NOWPAYMENTS_PRODUCTION_API = "https://api.nowpayments.io/v1"

/**
 * Sandbox host. The sandbox collection is no longer kept in sync with production
 * (NOWPayments, 2025), but this is still the sandbox base URL their docs use.
 */
export const NOWPAYMENTS_SANDBOX_API = "https://api-sandbox.nowpayments.io/v1"

export type NowpaymentsConfig = {
  ready: boolean
  sandbox: boolean
  apiKey: string
  ipnSecret: string
  baseUrl: string
  minUsd: number
  maxUsd: number
  maxPending: number
  cooldownMs: number
}

function positiveNumber(raw: string | undefined, fallback: number): number {
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : fallback
}

/** Sandbox stays on unless NOWPAYMENTS_SANDBOX is exactly "false". */
export function nowpaymentsConfig(): NowpaymentsConfig {
  const apiKey = process.env.NOWPAYMENTS_API_KEY?.trim() ?? ""
  const ipnSecret = process.env.NOWPAYMENTS_IPN_SECRET?.trim() ?? ""
  const enabled = process.env.NOWPAYMENTS_ENABLED === "true"
  const sandbox = process.env.NOWPAYMENTS_SANDBOX !== "false"
  return {
    ready: enabled && apiKey.length > 0 && ipnSecret.length > 0,
    sandbox,
    apiKey,
    ipnSecret,
    baseUrl: sandbox ? NOWPAYMENTS_SANDBOX_API : NOWPAYMENTS_PRODUCTION_API,
    minUsd: positiveNumber(process.env.DEPOSIT_MIN_USD, 5),
    maxUsd: positiveNumber(process.env.DEPOSIT_MAX_USD, 2000),
    maxPending: positiveNumber(process.env.DEPOSIT_MAX_PENDING, 5),
    cooldownMs: positiveNumber(process.env.DEPOSIT_COOLDOWN_SEC, 20) * 1000,
  }
}

export function maskSecrets(text: string): string {
  const secrets = [process.env.NOWPAYMENTS_API_KEY, process.env.NOWPAYMENTS_IPN_SECRET]
  let out = text
  for (const secret of secrets) {
    const value = secret?.trim()
    if (!value || value.length < 4) continue
    out = out.split(value).join("***")
  }
  return out
}

export function logDeposit(event: string, fields: Record<string, string | number | boolean | null | undefined>): void {
  const safe: Record<string, unknown> = { scope: "deposit", event }
  for (const [key, value] of Object.entries(fields)) {
    if (value == null) continue
    safe[key] = typeof value === "string" ? maskSecrets(value) : value
  }
  console.info(JSON.stringify(safe))
}

/**
 * Recursive key sort from the current NOWPayments Node IPN example.
 * Arrays are objects in that example, so they are sorted the same way.
 */
export function sortNowpaymentsValue(value: unknown): unknown {
  if (!value || typeof value !== "object") return value
  return Object.keys(value as Record<string, unknown>).sort().reduce<Record<string, unknown>>((result, key) => {
    const child = (value as Record<string, unknown>)[key]
    result[key] = child && typeof child === "object" ? sortNowpaymentsValue(child) : child
    return result
  }, {})
}

export function nowpaymentsSignature(payload: unknown, secret: string): string {
  return createHmac("sha512", secret).update(JSON.stringify(sortNowpaymentsValue(payload))).digest("hex")
}

export function verifyNowpaymentsSignature(payload: unknown, header: string | null, secret: string): boolean {
  if (!header || !secret) return false
  const received = header.trim().toLowerCase()
  if (!/^[0-9a-f]{128}$/.test(received)) return false
  const expected = nowpaymentsSignature(payload, secret)
  return timingSafeEqual(Buffer.from(expected), Buffer.from(received))
}

export function stripSecretFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecretFields)
  if (!value || typeof value !== "object") return value
  const out: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (/secret|api[_-]?key|token|password/i.test(key)) continue
    out[key] = stripSecretFields(child)
  }
  return out
}

export class NowpaymentsError extends Error {
  code: "provider_down" | "provider_rejected"
  constructor(code: "provider_down" | "provider_rejected") {
    super(code)
    this.code = code
  }
}

async function nowpaymentsFetch(path: string, init?: RequestInit): Promise<Response> {
  const cfg = nowpaymentsConfig()
  if (!cfg.ready) throw new NowpaymentsError("provider_down")
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), init?.method === "GET" ? 2500 : 8000)
  try {
    return await fetch(`${cfg.baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "x-api-key": cfg.apiKey,
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    })
  } catch (err) {
    logDeposit("provider_request_failed", { path, reason: err instanceof Error ? err.name : "error" })
    throw new NowpaymentsError("provider_down")
  } finally {
    clearTimeout(timer)
  }
}

export async function nowpaymentsApiUp(): Promise<boolean> {
  try {
    const res = await nowpaymentsFetch("/status")
    if (!res.ok) return false
    const body = await res.json().catch(() => null) as { message?: string } | null
    return body?.message === "OK"
  } catch {
    return false
  }
}

/** Fiat minimum for BTC, used as a reference before the customer picks a coin on the invoice page. */
export async function nowpaymentsFiatMinimumUsd(): Promise<number | null> {
  try {
    const res = await nowpaymentsFetch("/min-amount?currency_from=btc&currency_to=btc&fiat_equivalent=usd")
    if (!res.ok) return null
    const body = await res.json().catch(() => null) as { fiat_equivalent?: number } | null
    const value = Number(body?.fiat_equivalent)
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}

export type InvoiceResult = { invoiceUrl: string; invoiceId: string }

export async function createNowpaymentsInvoice(input: {
  priceAmount: number
  orderId: string
  ipnCallbackUrl: string
  successUrl: string
  cancelUrl: string
}): Promise<InvoiceResult> {
  const res = await nowpaymentsFetch("/invoice", {
    method: "POST",
    body: JSON.stringify({
      price_amount: input.priceAmount,
      price_currency: "usd",
      order_id: input.orderId,
      order_description: "SkinApex balance deposit",
      ipn_callback_url: input.ipnCallbackUrl,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
    }),
  })
  const body = await res.json().catch(() => null) as { invoice_url?: string; id?: string | number } | null
  if (!res.ok || !body?.invoice_url || body.id == null) {
    logDeposit("invoice_rejected", { orderId: input.orderId, http: res.status })
    throw new NowpaymentsError(res.status >= 500 ? "provider_down" : "provider_rejected")
  }
  let url: URL
  try {
    url = new URL(body.invoice_url)
  } catch {
    throw new NowpaymentsError("provider_rejected")
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith("nowpayments.io")) {
    logDeposit("invoice_url_rejected", { orderId: input.orderId })
    throw new NowpaymentsError("provider_rejected")
  }
  return { invoiceUrl: url.toString(), invoiceId: String(body.id) }
}

export type ProviderPayment = {
  payment_id?: string | number
  parent_payment_id?: string | number | null
  payment_status?: string
  price_amount?: number
  price_currency?: string
  pay_currency?: string
  pay_amount?: number
  actually_paid?: number
  actually_paid_at_fiat?: number
  order_id?: string | null
}

export async function getNowpaymentsPayment(paymentId: string): Promise<ProviderPayment | null> {
  const res = await nowpaymentsFetch(`/payment/${encodeURIComponent(paymentId)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new NowpaymentsError("provider_down")
  const body = await res.json().catch(() => null) as ProviderPayment | null
  if (!body || typeof body !== "object") throw new NowpaymentsError("provider_down")
  return body
}
