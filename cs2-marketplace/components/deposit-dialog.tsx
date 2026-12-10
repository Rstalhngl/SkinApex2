"use client"

import { useEffect, useState } from "react"
import { Wallet } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { headerPanelClass } from "@/components/header-panel"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"

const PRESETS = [1000, 5000, 10000, 20000]

export function DepositDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { deposit } = useMarket()
  const { t } = useI18n()
  const [amount, setAmount] = useState("1000")
  const [enabled, setEnabled] = useState<boolean | null>(null)

  useEffect(() => {
    if (!open) return
    void fetch("/api/config")
      .then((r) => r.json())
      .then((d: { demoDeposits?: boolean; paymentDeposits?: boolean }) =>
        setEnabled(Boolean(d.demoDeposits || d.paymentDeposits)),
      )
      .catch(() => setEnabled(false))
  }, [open])

  const handleDeposit = async () => {
    const value = Number.parseFloat(amount)
    if (Number.isNaN(value) || value <= 0) return

    const cfg = await fetch("/api/config").then((r) => r.json()).catch(() => ({}))
    if (cfg.paymentDeposits && !cfg.demoDeposits) {
      const res = await fetch("/api/payments/deposit/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountTry: value }),
        credentials: "same-origin",
      })
      const data = await res.json().catch(() => ({}))
      if (data.checkoutUrl && typeof data.checkoutUrl === "string") {
        window.location.href = data.checkoutUrl
        return
      }
    }

    await deposit(value)
    onOpenChange(false)
    setAmount("1000")
  }

  const loading = enabled === null
  const disabled = enabled === false

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${headerPanelClass} gap-4 p-6 sm:max-w-md`}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#EEF0F7]">
            <Wallet className="h-5 w-5 text-brand" />
            {t("deposit.title")}
          </DialogTitle>
          <DialogDescription className="text-[#9AA1B5]">
            {disabled ? t("deposit.disabled") : t("deposit.desc")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className="py-6 text-center text-sm text-[#9AA1B5]">...</p>
        ) : disabled ? (
          <p className="rounded-[14px] border border-[#232839] bg-[#0B0D14] p-4 text-sm text-[#9AA1B5]">
            {t("deposit.unavailableBody")}
          </p>
        ) : (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => setAmount(String(preset))}
                  className="rounded-[10px] border border-[#232839] bg-[#0B0D14] py-2 text-sm font-semibold text-[#EEF0F7] transition-colors hover:border-brand hover:text-brand"
                >
                  {new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(preset)}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <Label htmlFor="deposit-amount" className="text-xs uppercase text-[#9AA1B5]">
                {t("deposit.custom")}
              </Label>
              <Input
                id="deposit-amount"
                type="number"
                min={100}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="border-[#232839] bg-[#0B0D14] text-[#EEF0F7] selection:bg-brand selection:text-[#0B0D14] focus-visible:border-brand focus-visible:ring-brand"
              />
            </div>
          </div>
        )}

        {!loading && !disabled && (
          <DialogFooter>
            <Button
              onClick={handleDeposit}
              className="min-h-11 w-full rounded-[12px] bg-brand font-bold text-[#0B0D14] hover:bg-brand/90 focus-visible:border-brand focus-visible:ring-brand"
            >
              {t("deposit.button")} {amount && Number.parseFloat(amount) > 0 ? new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(Number.parseFloat(amount)) : ""}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
