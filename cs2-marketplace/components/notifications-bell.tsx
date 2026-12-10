"use client"

import { useEffect, useRef, useState } from "react"
import { Bell, Handshake, PackageCheck } from "lucide-react"
import {
  getUserNotifications, getUserUnreadCount, markUserNotificationsRead,
  subscribeUserNotifications, syncUserNotifications,
} from "@/lib/user-notifications"
import { headerPanelClass } from "@/components/header-panel"
import { cn } from "@/lib/utils"
import { useMarket } from "@/components/market-provider"
import { LoginGate } from "@/components/login-gate"
import { useI18n } from "@/lib/i18n"

function timeAgo(ts: number, t: (k: string, v?: Record<string, string|number>) => string): string {
  const diff = Date.now() - ts
  if (diff < 60_000) return t("notif.justNow")
  if (diff < 3_600_000) return t("notif.minsAgo", { n: Math.floor(diff / 60_000) })
  return t("notif.hoursAgo", { n: Math.floor(diff / 3_600_000) })
}

export function NotificationsBell({
  open: controlledOpen,
  onOpenChange,
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
} = {}) {
  const { isLoggedIn, steamProfile } = useMarket()
  const { t } = useI18n()
  const [internalOpen, setInternalOpen] = useState(false)
  const open = controlledOpen ?? internalOpen
  const setOpen = (next: boolean) => {
    onOpenChange?.(next)
    if (controlledOpen === undefined) setInternalOpen(next)
  }
  const [notifications, setNotifications] = useState(() => getUserNotifications())
  const [unread, setUnread] = useState(() => getUserUnreadCount())
  const ref = useRef<HTMLDivElement>(null)

  const refresh = () => {
    setNotifications([...getUserNotifications()])
    setUnread(getUserUnreadCount())
  }

  useEffect(() => subscribeUserNotifications(refresh), [])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const handleOpen = () => {
    const willOpen = !open
    setOpen(willOpen)
    if (willOpen && steamProfile?.steamId) {
      void syncUserNotifications(steamProfile.steamId)
      refresh()
    }
    if (willOpen && unread > 0 && steamProfile?.steamId) {
      setTimeout(() => {
        void markUserNotificationsRead(steamProfile.steamId)
        refresh()
      }, 1500)
    }
  }

  const handleRead = (id: string) => {
    if (steamProfile?.steamId) {
      void markUserNotificationsRead(steamProfile.steamId, [id])
    }
    refresh()
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={handleOpen}
        aria-label={t("notif.title")}
        className="relative hidden h-11 w-11 items-center justify-center rounded-[12px] border border-[#232839] bg-[#12151F] text-[#EEF0F7] md:flex"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-extrabold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className={cn(headerPanelClass, "fixed inset-x-3 top-16 z-[70] w-auto p-0 md:absolute md:inset-x-auto md:right-0 md:top-12 md:w-80")}>
          <div className="flex items-center justify-between border-b border-[#232839] px-4 py-3">
            <span className="text-sm font-bold text-[#EEF0F7]">{t("notif.title")}</span>
            {notifications.length > 0 && (
              <button
                onClick={() => {
                  if (steamProfile?.steamId) void markUserNotificationsRead(steamProfile.steamId)
                  refresh()
                }}
                className="text-[11px] text-[#9AA1B5] hover:text-[#EEF0F7]"
              >
                {t("notif.markAll")}
              </button>
            )}
          </div>

          {!isLoggedIn ? (
            <div className="px-1 py-2">
              <LoginGate />
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-[#9AA1B5]">
              <Bell className="h-8 w-8 opacity-30" />
              <p className="text-xs">{t("notif.empty")}</p>
            </div>
          ) : (
            <ul className="scrollbar-skinapex max-h-72 divide-y divide-[#232839] overflow-y-auto overscroll-y-contain pr-0.5">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  onClick={() => handleRead(n.id)}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors hover:bg-[#1A1F33]",
                    !n.read && "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]",
                  )}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1A1F33]">
                    {n.message.includes("teklif") || n.message.includes("Teklif")
                      ? <Handshake className="h-3.5 w-3.5 text-brand" />
                      : <PackageCheck className="h-3.5 w-3.5 text-brand" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-xs leading-snug", !n.read ? "font-semibold text-[#EEF0F7]" : "text-[#9AA1B5]")}>
                      {n.message}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#9AA1B5]/60">{timeAgo(n.createdAt, t)}</p>
                  </div>
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
