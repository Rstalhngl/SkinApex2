"use client"

import { RotateCcw, Search } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Input } from "@/components/ui/input"
import { FloatRangeFilter } from "@/components/float-wear-bar"
import { FLOAT_MAX, FLOAT_MIN } from "@/lib/float-wear"
import { useCurrency } from "@/lib/currency"
import { formatCompactPrice } from "@/lib/display-fx"
import { useI18n } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { RARITIES, type CategoryKey, type Rarity } from "@/lib/skins"

export type SortKey =
  | "all"
  | "popular"
  | "newest"
  | "discount-desc"
  | "price-asc"
  | "price-desc"
  | "float-asc"
  | "float-desc"
export type ExteriorFilter = "all" | "FN" | "MW" | "FT" | "WW" | "BS"

export interface Filters {
  sort: SortKey
  st: boolean
  sv: boolean
  normal: boolean
  exterior: ExteriorFilter
  category: CategoryKey | null
  weapon: string | null
  rarity: Rarity | null
  priceMin: number
  priceMax: number
  floatMin: number
  floatMax: number
}

export const FLOAT_FILTER_MIN = FLOAT_MIN
export const FLOAT_FILTER_MAX = FLOAT_MAX

export const PRICE_FILTER_MAX = 200000 // TRY

const PRICE_PRESETS: { min: number; max: number }[] = [
  { min: 0, max: 500 },
  { min: 500, max: 2500 },
  { min: 2500, max: 12000 },
  { min: 12000, max: PRICE_FILTER_MAX },
]

export function FilterSidebar({
  filters,
  search,
  onSearch,
  onChange,
  onReset,
}: {
  filters: Filters
  search: string
  onSearch: (value: string) => void
  onChange: (filters: Filters) => void
  onReset?: () => void
}) {
  const { t } = useI18n()
  useCurrency()
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const presetLabel = (min: number, max: number) => {
    if (min <= 0) return `< ${formatCompactPrice(max)}`
    if (max >= PRICE_FILTER_MAX) return `${formatCompactPrice(min)}+`
    return `${formatCompactPrice(min)}–${formatCompactPrice(max)}`
  }

  return (
    <div className="space-y-5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={t("filter.search")}
          aria-label={t("filter.search")}
          className="h-10 border-border bg-input pl-9 text-sm text-foreground"
        />
      </div>

      <div className="space-y-3">
        <Label className="text-xs font-semibold text-foreground">{t("filter.priceRange")}</Label>
        <Slider
          min={0}
          max={PRICE_FILTER_MAX}
          step={500}
          value={[filters.priceMin, Math.min(filters.priceMax, PRICE_FILTER_MAX)]}
          onValueChange={([min, max]) => set({ priceMin: min, priceMax: max })}
        />
        <div className="grid grid-cols-2 gap-2">
          <PriceField
            label={t("filter.from")}
            value={filters.priceMin || null}
            placeholder="0"
            emptyValue={0}
            onChange={(value) => set({ priceMin: Math.min(value, filters.priceMax) })}
          />
          <PriceField
            label={t("filter.to")}
            value={filters.priceMax >= PRICE_FILTER_MAX ? null : filters.priceMax}
            placeholder="∞"
            emptyValue={PRICE_FILTER_MAX}
            onChange={(value) => set({ priceMax: Math.max(value, filters.priceMin) })}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRICE_PRESETS.map((preset) => {
            const active = filters.priceMin === preset.min && filters.priceMax === preset.max
            return (
              <button
                key={`${preset.min}-${preset.max}`}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  set(
                    active
                      ? { priceMin: 0, priceMax: PRICE_FILTER_MAX }
                      : { priceMin: preset.min, priceMax: preset.max },
                  )
                }
                className={cn(
                  "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-input text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {presetLabel(preset.min, preset.max)}
              </button>
            )
          })}
        </div>
      </div>

      <FloatRangeFilter
        floatMin={filters.floatMin}
        floatMax={filters.floatMax}
        onChange={(patch) => set(patch)}
        wearLabel={t("filter.wear")}
        minLabel={t("filter.floatMin")}
        maxLabel={t("filter.floatMax")}
      />

      <div className="space-y-3">
        <Label className="text-xs font-semibold text-foreground">{t("filter.special")}</Label>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
          <CheckRow
            id="filter-st"
            checked={filters.st}
            onChange={(v) => set({ st: v })}
            color="stattrak"
            label="StatTrak™"
          />
          <CheckRow
            id="filter-sv"
            checked={filters.sv}
            onChange={(v) => set({ sv: v })}
            color="souvenir"
            label="Souvenir"
          />
          <CheckRow
            id="filter-normal"
            checked={filters.normal}
            onChange={(v) => set({ normal: v })}
            color="normal"
            label={t("filter.normal")}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs font-semibold text-foreground">{t("filter.rarity")}</Label>
        <div className="grid grid-cols-2 gap-1.5">
          {RARITIES.map((r) => {
            const active = filters.rarity === r.key
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => set({ rarity: active ? null : r.key })}
                aria-pressed={active}
                className={cn(
                  "flex items-center gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] font-semibold transition-colors",
                  active
                    ? "border-white/30 bg-white/10 text-white"
                    : "border-transparent text-muted-foreground hover:bg-white/5 hover:text-foreground",
                )}
              >
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-[4px] ring-1 ring-inset ring-black/25"
                  style={{ backgroundColor: r.color }}
                  aria-hidden="true"
                />
                {t(`rarity.${r.key}`)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Reset button at bottom */}
      {onReset && (
        <button
          onClick={onReset}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 py-1.5 text-[11px] font-semibold text-destructive transition-colors hover:bg-destructive/20"
        >
          <RotateCcw className="h-3 w-3" />
          {t("filter.reset")}
        </button>
      )}
    </div>
  )
}

function PriceField({
  label,
  value,
  placeholder,
  emptyValue,
  onChange,
}: {
  label: string
  value: number | null
  placeholder: string
  emptyValue: number
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] text-muted-foreground">{label}</span>
      <Input
        type="number"
        min={0}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => {
          const next = parseInt(e.target.value, 10)
          onChange(Number.isFinite(next) ? Math.max(0, next) : emptyValue)
        }}
        className="h-9 border-border bg-input text-sm text-foreground"
      />
    </label>
  )
}

function CheckRow({
  id,
  checked,
  onChange,
  color,
  label,
}: {
  id: string
  checked: boolean
  onChange: (v: boolean) => void
  color: "stattrak" | "souvenir" | "normal"
  label: string
}) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(Boolean(v))}
        className={cn(
          "border-border data-[state=checked]:border-transparent data-[state=checked]:text-black",
          color === "stattrak" && "data-[state=checked]:bg-[#cf6a32]",
          color === "souvenir" && "data-[state=checked]:bg-[#e4ae39]",
          color === "normal" && "data-[state=checked]:bg-foreground",
        )}
      />
      <Label
        htmlFor={id}
        className={cn(
          "cursor-pointer text-sm font-semibold",
          color === "stattrak" && "text-[#cf6a32]",
          color === "souvenir" && "text-[#e4ae39]",
          color === "normal" && "text-foreground",
        )}
      >
        {label}
      </Label>
    </div>
  )
}
