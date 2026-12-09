import { NextResponse } from "next/server"
import {
  getWithdrawMaxDailyTry,
  getWithdrawMaxPerTxTry,
  getWithdrawMinTry,
  isDemoDepositEnabled,
  isPaymentDepositEnabled,
  isWithdrawEnabled,
} from "@/lib/app-config"
import { isTradeBotEnabled } from "@/lib/trade-bot-config"

export async function GET() {
  return NextResponse.json({
    demoDeposits: isDemoDepositEnabled(),
    paymentDeposits: isPaymentDepositEnabled(),
    withdrawEnabled: isWithdrawEnabled(),
    withdrawMin: getWithdrawMinTry(),
    withdrawMaxPerTx: getWithdrawMaxPerTxTry(),
    withdrawMaxDaily: getWithdrawMaxDailyTry(),
    tradeBotEnabled: isTradeBotEnabled(),
  })
}
