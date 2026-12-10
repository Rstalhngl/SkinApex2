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
import { walletTryFromUsd } from "@/lib/fx-rate"
import { useI18n } from "@/lib/i18n"
import { formatPrice } from "@/lib/skins"

const PRESETS = [10, 25, 50, 100]

type UiStatus = "waiting" | "confirming" | "credited" | "expired" | "failed" | "needs_support"

type DepositView = {
  id: string
  priceAmount: number
  creditedAmount: number | null
  fxPending: boolean
  status: UiStatus
  invoiceUrl?: string
}

function usd(amount: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount)
}

export function DepositDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const [amount, setAmount] = useState("25")
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deposit, setDeposit] = useState<DepositView | null>(null)
  const [tryPerUsd, setTryPerUsd] = useState<number | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    void fetch("/api/config")
      .then((r) => r.json())
      .then((d: { cryptoDeposits?: boolean }) => setEnabled(Boolean(d.cryptoDeposits)))
      .catch(() => setEnabled(false))
    void fetch("/api/exchange-rate")
      .then((r) => r.json())
      .then((d: { source?: string; rate?: number }) => {
        setTryPerUsd(d.source === "live" && d.rate && d.rate > 1 ? d.rate : null)
      })
      .catch(() => setTryPerUsd(null))
  }, [open])

  useEffect(() => {
    if (!open || !deposit) return
    if (deposit.status === "credited" || deposit.status === "expired" || deposit.status === "failed" || deposit.status === "needs_support") return
    let stop = false
    const tick = async () => {
      const res = await fetch(`/api/deposits/${deposit.id}`, { credentials: "same-origin" })
      if (!res.ok || stop) return
      const data = await res.json().catch(() => null) as { deposit?: { status?: UiStatus; creditedAmount?: number | null; fxPending?: boolean } } | null
      const next = data?.deposit
      if (!next?.status || stop) return
      setDeposit((current) => {
        if (!current) return current
        if (current.status === next.status && current.creditedAmount === (next.creditedAmount ?? null) && current.fxPending === Boolean(next.fxPending)) {
          return current
        }
        return {
          ...current,
          status: next.status,
          creditedAmount: next.creditedAmount ?? null,
          fxPending: Boolean(next.fxPending),
        }
      })
    }
    const timer = window.setInterval(() => { void tick() }, 4000)
    return () => {
      stop = true
      window.clearInterval(timer)
    }
  }, [open, deposit])

  const handleDeposit = async () => {
    const value = Number.parseFloat(amount)
    setError(null)
    setBusy(true)
    try {
      const res = await fetch("/api/deposits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ amountUsd: value }),
      })
      const data = await res.json().catch(() => ({})) as {
        error?: string
        id?: string
        invoiceUrl?: string
        status?: UiStatus
        priceAmount?: number
        creditedAmount?: number | null
        fxPending?: boolean
      }
      if (!res.ok || !data.id) {
        const code = data.error
        if (code === "below_minimum") setError(t("deposit.error.minimum"))
        else if (code === "above_maximum") setError(t("deposit.error.maximum"))
        else if (code === "invalid_amount") setError(t("deposit.error.invalid"))
        else if (code === "too_many_pending") setError(t("deposit.error.pending"))
        else if (code === "cooldown") setError(t("deposit.error.cooldown"))
        else setError(t("deposit.error.provider"))
        return
      }
      const next: DepositView = {
        id: data.id,
        priceAmount: data.priceAmount ?? value,
        creditedAmount: data.creditedAmount ?? null,
        fxPending: Boolean(data.fxPending),
        status: data.status ?? "waiting",
        invoiceUrl: data.invoiceUrl,
      }
      setDeposit(next)
      if (data.invoiceUrl) window.open(data.invoiceUrl, "_blank", "noopener,noreferrer")
    } catch {
      setError(t("deposit.error.provider"))
    } finally {
      setBusy(false)
    }
  }

  const parsedAmount = Number.parseFloat(amount)
  const estimate = tryPerUsd && Number.isFinite(parsedAmount) && parsedAmount > 0
    ? walletTryFromUsd(parsedAmount, 1 / tryPerUsd)
    : null
  const loading = enabled === null
  const disabled = enabled === false
  const statusKey = deposit?.status === "needs_support"
    ? "deposit.status.needsSupport"
    : deposit?.status === "confirming"
      ? "deposit.status.confirming"
      : deposit?.status === "credited"
        ? "deposit.status.credited"
        : deposit?.status === "expired"
          ? "deposit.status.expired"
          : deposit?.status === "failed"
            ? "deposit.status.failed"
            : "deposit.status.waiting"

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
        ) : deposit ? (
          <div className="space-y-3 py-2">
            <p className="text-sm text-[#EEF0F7]">{usd(deposit.priceAmount)}</p>
            <p className="rounded-[14px] border border-[#232839] bg-[#0B0D14] p-4 text-sm text-[#EEF0F7]">
              {t(statusKey)}
            </p>
            {deposit.fxPending && (
              <p className="text-xs leading-relaxed text-[#9AA1B5]">{t("deposit.rateWait")}</p>
            )}
            {deposit.status === "credited" && deposit.creditedAmount != null && (
              <p className="text-sm font-semibold text-[#EEF0F7]">
                {t("deposit.creditedLine", { amount: formatPrice(deposit.creditedAmount) })}
              </p>
            )}
            {deposit.invoiceUrl && deposit.status === "waiting" && (
              <a href={deposit.invoiceUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand">
                {t("deposit.continue")}
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(String(preset))}
                  className="rounded-[10px] border border-[#232839] bg-[#0B0D14] py-2 text-sm font-semibold text-[#EEF0F7] transition-colors hover:border-brand hover:text-brand"
                >
                  {usd(preset)}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              <Label htmlFor="deposit-amount" className="text-xs uppercase text-[#9AA1B5]">
                {t("deposit.amountUsd")}
              </Label>
              <Input
                id="deposit-amount"
                type="number"
                min={5}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="border-[#232839] bg-[#0B0D14] text-[#EEF0F7] selection:bg-brand selection:text-[#0B0D14] focus-visible:border-brand focus-visible:ring-brand"
              />
            </div>
            <p className="text-xs leading-relaxed text-[#9AA1B5]">{t("deposit.feeNote")}</p>
            <p className="text-xs leading-relaxed text-[#9AA1B5]">
              {estimate != null
                ? t("deposit.estimate", { amount: formatPrice(estimate) })
                : t("deposit.estimateUnavailable")}
            </p>
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        )}

        {!loading && !disabled && !deposit && (
          <DialogFooter>
            <Button
              onClick={handleDeposit}
              disabled={busy}
              className="min-h-11 w-full rounded-[12px] bg-brand font-bold text-[#0B0D14] hover:bg-brand/90 focus-visible:border-brand focus-visible:ring-brand"
            >
              {t("deposit.continue")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
