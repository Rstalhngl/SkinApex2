"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useI18n } from "@/lib/i18n"
import { WEAPONS_BY_CATEGORY, type CategoryKey } from "@/lib/skins"
import { cn } from "@/lib/utils"

const NAV_CATEGORIES: CategoryKey[] = [
  "knife",
  "glove",
  "pistol",
  "rifle",
  "smg",
  "heavy",
  "agent",
  "sticker",
  "music",
]

export function CategoryNav({
  category,
  weapon,
  onChange,
}: {
  category: CategoryKey | null
  weapon: string | null
  onChange: (next: { category: CategoryKey | null; weapon: string | null }) => void
}) {
  const { t } = useI18n()
  const browsing = category == null

  return (
    <nav
      aria-label={t("nav.categories")}
      data-category-nav
      className="flex items-center gap-0.5 overflow-x-auto border-b border-border bg-card/85 px-4 py-1 backdrop-blur-md [scrollbar-width:none] md:px-[4%] [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        aria-pressed={browsing}
        onClick={() => onChange({ category: null, weapon: null })}
        className={cn(
          "shrink-0 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors",
          browsing
            ? "text-emerald-600 dark:text-[#3ddc84]"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {t("nav.browse")}
      </button>
      <span className="mx-1 h-4 w-px shrink-0 bg-border" aria-hidden />
      {NAV_CATEGORIES.map((key) => (
        <CategoryItem
          key={key}
          categoryKey={key}
          active={category === key}
          weapon={category === key ? weapon : null}
          onChange={onChange}
        />
      ))}
    </nav>
  )
}

function CategoryItem({
  categoryKey,
  active,
  weapon,
  onChange,
}: {
  categoryKey: CategoryKey
  active: boolean
  weapon: string | null
  onChange: (next: { category: CategoryKey | null; weapon: string | null }) => void
}) {
  const { t } = useI18n()
  const label = t(`category.${categoryKey}`)
  const weapons = WEAPONS_BY_CATEGORY[categoryKey]
  const hasMenu = weapons.length > 1

  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        aria-pressed={active && !weapon}
        onClick={() => {
          if (active && !weapon) onChange({ category: null, weapon: null })
          else onChange({ category: categoryKey, weapon: null })
        }}
        className={cn(
          "rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
          active
            ? "text-emerald-600 dark:text-[#3ddc84]"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {label}
      </button>
      {hasMenu && (
        <WeaponMenu
          label={label}
          active={active}
          weapon={weapon}
          weapons={weapons}
          onPickAll={() => onChange({ category: categoryKey, weapon: null })}
          onPick={(next) => onChange({ category: categoryKey, weapon: next })}
        />
      )}
    </div>
  )
}

function WeaponMenu({
  label,
  active,
  weapon,
  weapons,
  onPickAll,
  onPick,
}: {
  label: string
  active: boolean
  weapon: string | null
  weapons: string[]
  onPickAll: () => void
  onPick: (weapon: string) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [canHover, setCanHover] = useState(false)
  const closeTimer = useRef<number | null>(null)

  useEffect(() => {
    setCanHover(window.matchMedia("(hover: hover) and (pointer: fine)").matches)
    return () => {
      if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
    }
  }, [])

  const openNow = () => {
    if (!canHover) return
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
    setOpen(true)
  }
  const closeSoon = () => {
    if (!canHover) return
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setOpen(false), 140)
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        aria-label={t("nav.openWeapons", { category: label })}
        onMouseEnter={openNow}
        onMouseLeave={closeSoon}
        className={cn(
          "-ml-0.5 flex items-center rounded-md border-0 bg-transparent p-1 outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          active ? "text-emerald-600 dark:text-[#3ddc84]" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        onMouseEnter={openNow}
        onMouseLeave={closeSoon}
        className="scrollbar-skinapex max-h-80 min-w-44 overflow-y-auto border-border bg-card"
      >
        <DropdownMenuItem
          onClick={onPickAll}
          className={cn(
            "cursor-pointer text-foreground focus:bg-input focus:text-primary",
            active && !weapon && "text-emerald-600 dark:text-[#3ddc84]",
          )}
        >
          {t("nav.allInCategory", { category: label })}
        </DropdownMenuItem>
        {weapons.map((name) => (
          <DropdownMenuItem
            key={name}
            onClick={() => onPick(name)}
            className={cn(
              "cursor-pointer text-foreground focus:bg-input focus:text-primary",
              weapon === name && "text-emerald-600 dark:text-[#3ddc84]",
            )}
          >
            {name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
