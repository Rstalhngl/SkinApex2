/** Display-only FX. Balances and charges stay in TRY. */

let code = "TRY"
let perTry: Record<string, number> = { TRY: 1 }

const ZERO_DECIMALS = new Set(["JPY", "KRW", "ISK", "HUF"])

/** Convert a USD market price into TRY using the live display rate. */
export function tryFromUsd(usd: number): number {
  const usdPerTry = perTry.USD
  if (usdPerTry && usdPerTry > 0) return usd / usdPerTry
  return usd * 45.96
}

export function setDisplayFx(nextCode: string, ratesPerTry: Record<string, number>) {
  code = nextCode
  perTry = ratesPerTry
}

export function getDisplayCurrency(): string {
  return code
}

function displayAmount(tryValue: number, currency: string): { shown: number; unit: string } {
  const rate = currency === "TRY" ? 1 : perTry[currency]
  const amount = rate && Number.isFinite(rate) ? tryValue * rate : tryValue
  const shown = currency === "TRY" || !rate ? tryValue : amount
  const unit = currency === "TRY" || !rate ? "TRY" : currency
  return { shown, unit }
}

export function formatTryAmount(tryValue: number, currency = code): string {
  const { shown, unit } = displayAmount(tryValue, currency)
  const digits = ZERO_DECIMALS.has(unit) ? 0 : 2
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: unit,
    minimumFractionDigits: unit === "USD" ? digits : 0,
    maximumFractionDigits: digits,
  }).format(digits === 0 ? Math.round(shown) : shown)
}

/** Whole-unit price for tight cards. TRY uses the lira sign, for example ₺21.042. */
export function formatCompactPrice(tryValue: number, currency = code): string {
  const { shown, unit } = displayAmount(tryValue, currency)
  if (unit === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(shown)
  }
  return new Intl.NumberFormat(unit === "TRY" ? "tr-TR" : "en-US", {
    style: "currency",
    currency: unit,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(shown))
}