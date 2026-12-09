/** Platform fee taken from each sale. */
export const PLATFORM_COMMISSION = 0.04

/** Round a lira amount to kuruş. */
export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

/** Seller proceeds after the platform commission, in kuruş. */
export function netAfterCommission(amount: number, rate: number): number {
  const commission = roundMoney(amount * rate)
  return roundMoney(amount - commission)
}
