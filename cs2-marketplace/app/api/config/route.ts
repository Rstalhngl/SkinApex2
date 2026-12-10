import { NextResponse } from "next/server"
import {
  getWithdrawMaxDailyTry,
  getWithdrawMaxPerTxTry,
  getWithdrawMinTry,
  isDemoDepositEnabled,
  isPaymentDepositEnabled,
  isWithdrawEnabled,
} from "@/lib/app-config"
import { nowpaymentsConfig } from "@/lib/nowpayments"
import { isTradeBotEnabled } from "@/lib/trade-bot-config"

export async function GET() {
  const crypto = nowpaymentsConfig()
  return NextResponse.json({
    demoDeposits: isDemoDepositEnabled(),
    paymentDeposits: isPaymentDepositEnabled(),
    cryptoDeposits: crypto.ready,
    depositMinUsd: crypto.minUsd,
    depositMaxUsd: crypto.maxUsd,
    withdrawEnabled: isWithdrawEnabled(),
    withdrawMin: getWithdrawMinTry(),
    withdrawMaxPerTx: getWithdrawMaxPerTxTry(),
    withdrawMaxDaily: getWithdrawMaxDailyTry(),
    tradeBotEnabled: isTradeBotEnabled(),
  })
}
