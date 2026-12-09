/** Display-only FX. Balances and charges stay in TRY. */

let code = "TRY"
let perTry: Record<string, number> = { TRY: 1 }

const ZERO_DECIMALS = new Set(["TRY", "JPY", "KRW", "ISK", "HUF"])

export function setDisplayFx(nextCode: string, ratesPerTry: Record<string, number>) {
  code = nextCode
  perTry = ratesPerTry
}

export function getDisplayCurrency(): string {
  return code
}

export function formatTryAmount(tryValue: number, currency = code): string {
  const rate = currency === "TRY" ? 1 : perTry[currency]
  const amount = rate && Number.isFinite(rate) ? tryValue * rate : tryValue
  const digits = ZERO_DECIMALS.has(currency) ? 0 : 2
  const shown = currency === "TRY" || !rate ? tryValue : amount
  const unit = currency === "TRY" || !rate ? "TRY" : currency
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: unit,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(digits === 0 ? Math.round(shown) : shown)
}