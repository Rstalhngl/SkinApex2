import type { InventoryItem } from "@/lib/inventory-types"
import {
  itemHasFloat, parseAssetWear, resolveItemPhase,
} from "@/lib/item-wear"
import { resolveItemType } from "@/lib/skins"
import { resolveInspectLink } from "@/lib/inspect-link"
import { NextRequest, NextResponse } from "next/server"
import {
  fetchSteamInventoryPage,
  getSteamInventoryRateLimitRemainingMs,
} from "@/lib/steam-community-inventory"
import {
  getInventorySnapshot,
  saveInventorySnapshot,
  type InventorySnapshot,
} from "@/lib/inventory-snapshot-store"
import { snapshotHasInspectPayload } from "@/lib/inspect-backfill"
import { cacheUserAssetIds, rememberInspectLinks } from "@/lib/steam-inventory"
import { cancelActiveListingsForSeller } from "@/lib/listings-store"
import { publishListingsChanged } from "@/lib/ws-publish"
import { isSession, requireSession } from "@/lib/api-auth"

const STEAM_IMG = "https://community.akamai.steamstatic.com/economy/image/"
const INV_RESPONSE_CACHE_MS = 5 * 60_000
const INV_STALE_MAX_MS = 45 * 60_000
const INV_SNAPSHOT_STALE_MAX_MS = 24 * 60 * 60_000
const INV_LOAD_TIMEOUT_MS = 12_000
const MIN_STEAM_FETCH_GAP_MS = Number(process.env.STEAM_INVENTORY_USER_GAP_MS) || 0

type InvCacheEntry = { items: InventoryItem[]; total: number; at: number }
const invResponseCache = new Map<string, InvCacheEntry>()
const inflightBySteamId = new Map<string, Promise<{ items: InventoryItem[]; total: number }>>()
const lastSteamFetchAt = new Map<string, number>()
const refreshBurstByUser = new Map<string, { count: number; resetAt: number }>()
const REFRESH_BURST_MAX = 5
const REFRESH_BURST_WINDOW_MS = 60_000

function memoryEntryFromSnapshot(snap: InventorySnapshot): InvCacheEntry {
  return { items: snap.items, total: snap.total, at: snap.fetchedAt }
}

function hydrateMemoryFromSnapshot(steamId: string, snap: InventorySnapshot): InvCacheEntry {
  const entry = memoryEntryFromSnapshot(snap)
  invResponseCache.set(steamId, entry)
  return entry
}

async function returnStaleIfAny(steamId: string, reason: string) {
  const mem = invResponseCache.get(steamId)
  const maxAge = reason === "steam_429" ? INV_SNAPSHOT_STALE_MAX_MS : INV_STALE_MAX_MS
  if (mem && Date.now() - mem.at < maxAge) {
    return NextResponse.json({
      items: mem.items,
      total: mem.total,
      cached: true,
      stale: true,
      staleReason: reason,
    })
  }
  const snap = await getInventorySnapshot(steamId)
  if (snap && Date.now() - snap.fetchedAt < maxAge) {
    hydrateMemoryFromSnapshot(steamId, snap)
    return NextResponse.json({
      items: snap.items,
      total: snap.total,
      cached: true,
      stale: true,
      staleReason: reason,
    })
  }
  return null
}

function withInventoryTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms)
    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

async function loadInventoryFromSteam(steamId: string): Promise<{ items: InventoryItem[]; total: number }> {
  const page1 = await fetchSteamInventoryPage<SteamAsset, SteamDescription>(steamId)
  let allAssets = [...page1.assets]
  let allDescriptions = [...page1.descriptions]
  const total = page1.total

  if (page1.more && page1.lastAssetId) {
    const page2 = await fetchSteamInventoryPage<SteamAsset, SteamDescription>(steamId, page1.lastAssetId)
    allAssets = [...allAssets, ...page2.assets]
    allDescriptions = [...allDescriptions, ...page2.descriptions]

    if (page2.more && page2.lastAssetId) {
      const page3 = await fetchSteamInventoryPage<SteamAsset, SteamDescription>(steamId, page2.lastAssetId)
      allAssets = [...allAssets, ...page3.assets]
      allDescriptions = [...allDescriptions, ...page3.descriptions]
    }
  }

  const items = parseInventory(allAssets, allDescriptions, steamId)
  cacheUserAssetIds(steamId, items.map((item) => item.assetId))
  const inspectLinks = new Map<string, string>()
  for (const item of items) {
    if (item.inspectLink) inspectLinks.set(item.assetId, item.inspectLink)
  }
  rememberInspectLinks(steamId, inspectLinks)
  const at = Date.now()
  invResponseCache.set(steamId, { items, total, at })
  lastSteamFetchAt.set(steamId, at)
  void saveInventorySnapshot(steamId, { items, total, fetchedAt: at }).catch((err) => {
    console.error("Inventory snapshot save failed:", err)
  })
  return { items, total }
}

interface SteamAsset {
  appid: number
  classid: string
  instanceid: string
  assetid: string
  amount: string
  asset_properties?: { propertyid: number; int_value?: string; float_value?: string; string_value?: string }[]
}

interface SteamDescription {
  classid: string
  instanceid: string
  name: string
  market_hash_name: string
  tradable: number
  marketable: number
  icon_url: string
  type: string
  tags: { category: string; internal_name: string; localized_tag_name: string }[]
  actions?: { name?: string; link?: string }[] | null
  market_actions?: { name?: string; link?: string }[] | null
}



const RARITY_COLORS: Record<string, string> = {
  "Contraband": "#e4ae39",
  "Covert": "#eb4b4b",
  "Classified": "#d32ce6",
  "Restricted": "#8847ff",
  "Mil-Spec Grade": "#4b69ff",
  "Industrial Grade": "#5e98d9",
  "Base Grade": "#b0c3d9",
  "Consumer Grade": "#b0c3d9",
  "High Grade": "#4b69ff",
  "Remarkable": "#8847ff",
  "Exotic": "#d32ce6",
  "Extraordinary": "#eb4b4b",
  "Distinguished": "#4b69ff",
  "Exceptional": "#8847ff",
  "Superior": "#d32ce6",
  "Master": "#eb4b4b",
}

const RARITY_ORDER = [
  "Contraband", "Covert", "Extraordinary", "Master", "Classified", "Superior",
  "Restricted", "Exotic", "Exceptional", "Mil-Spec Grade", "Remarkable",
  "Distinguished", "Industrial Grade", "High Grade", "Consumer Grade", "Base Grade",
]

function parseInventory(assets: SteamAsset[], descriptions: SteamDescription[], steamId: string): InventoryItem[] {
  const descMap = new Map<string, SteamDescription>()
  for (const d of descriptions) {
    descMap.set(`${d.classid}_${d.instanceid}`, d)
  }

  const items: InventoryItem[] = []
  for (const asset of assets) {
    const desc = descMap.get(`${asset.classid}_${asset.instanceid}`)
    if (!desc) continue

    const tags: Record<string, string> = {}
    for (const tag of (desc.tags || [])) {
      tags[tag.category] = tag.localized_tag_name
    }

    const rarity = tags["Rarity"] || tags["Quality"] || ""
    const exterior = tags["Exterior"] || ""
    const type = resolveItemType(
      tags["Type"] || desc.type || "",
      desc.name,
      desc.market_hash_name,
    )
    const hasFloat = itemHasFloat(type, desc.name, desc.market_hash_name)
    const wear = parseAssetWear(asset.asset_properties)
    const phase = resolveItemPhase(desc.tags, desc.name, desc.market_hash_name)

    items.push({
      assetId: asset.assetid,
      name: desc.name,
      marketHashName: desc.market_hash_name,
      tradable: desc.tradable === 1,
      marketable: desc.marketable === 1,
      img: desc.icon_url ? `${STEAM_IMG}${desc.icon_url}` : "/placeholder.svg",
      exterior,
      rarity,
      rarityColor: RARITY_COLORS[rarity] || "#b0c3d9",
      type,
      stattrak: desc.name.includes("StatTrak™"),
      souvenir: desc.name.includes("Souvenir"),
      hasFloat,
      float: hasFloat ? wear.float : undefined,
      patternSeed: hasFloat ? wear.patternSeed : undefined,
      phase: hasFloat ? phase : undefined,
      inspectLink: resolveInspectLink(desc, steamId, asset.assetid, asset.asset_properties),
      assetProperties: asset.asset_properties?.length ? asset.asset_properties : undefined,
      inspectActions: desc.actions?.length ? desc.actions : undefined,
      marketActions: desc.market_actions?.length ? desc.market_actions : undefined,
    })
  }

  items.sort((a, b) => {
    if (a.tradable !== b.tradable) return a.tradable ? -1 : 1
    return RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity)
  })

  return items
}

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (!isSession(session)) return session

  const steamId = request.nextUrl.searchParams.get("steamId")
  if (!steamId) return NextResponse.json({ error: "steamId required" }, { status: 400 })
  if (steamId !== session.steamId) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 })
  }

  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1"
  const forceLive = request.nextUrl.searchParams.get("forceLive") === "1"

  if (forceRefresh && !forceLive) {
    const now = Date.now()
    let burst = refreshBurstByUser.get(steamId)
    if (!burst || now > burst.resetAt) {
      burst = { count: 0, resetAt: now + REFRESH_BURST_WINDOW_MS }
    }
    burst.count++
    refreshBurstByUser.set(steamId, burst)
    if (burst.count > REFRESH_BURST_MAX) {
      return NextResponse.json(
        {
          error: "rate_limited",
          retryAfterSeconds: Math.ceil((burst.resetAt - now) / 1000),
          items: [],
        },
        { status: 429 },
      )
    }
  }

  let cached = invResponseCache.get(steamId)
  if (!cached) {
    try {
      const snap = await getInventorySnapshot(steamId)
      if (snap) cached = hydrateMemoryFromSnapshot(steamId, snap)
    } catch (err) {
      console.error("Inventory snapshot read failed:", err)
    }
  }

  const snapshotMissingProperties = cached ? !snapshotHasInspectPayload(cached.items) : false
  if (!forceLive && !forceRefresh && cached && Date.now() - cached.at < INV_RESPONSE_CACHE_MS) {
    return NextResponse.json({ items: cached.items, total: cached.total, cached: true, snapshotMissingProperties })
  }

  const rateLimitMs = getSteamInventoryRateLimitRemainingMs()
  if (rateLimitMs > 0) {
    const retryAfterSeconds = Math.ceil(rateLimitMs / 1000)
    if (forceLive) {
      return NextResponse.json(
        {
          error: "steam_429",
          items: [],
          retryAfterSeconds,
          snapshotMissingProperties,
        },
        { status: 429 },
      )
    }
    const staleRes = await returnStaleIfAny(steamId, "steam_429")
    if (staleRes) return staleRes
    return NextResponse.json({
      error: "steam_429",
      items: [],
      retryAfterSeconds,
    })
  }

  const lastFetch = forceLive || snapshotMissingProperties
    ? 0
    : (lastSteamFetchAt.get(steamId) ?? cached?.at ?? 0)
  const userGapRemaining = lastFetch + MIN_STEAM_FETCH_GAP_MS - Date.now()
  if (!forceLive && userGapRemaining > 0) {
    if (cached) {
      return NextResponse.json({
        items: cached.items,
        total: cached.total,
        cached: true,
        stale: true,
        staleReason: "user_throttle",
        retryAfterSeconds: Math.ceil(userGapRemaining / 1000),
      })
    }
  }

  try {
    let pending = inflightBySteamId.get(steamId)
    if (!pending) {
      pending = withInventoryTimeout(
        loadInventoryFromSteam(steamId),
        INV_LOAD_TIMEOUT_MS,
      ).finally(() => {
        inflightBySteamId.delete(steamId)
      })
      inflightBySteamId.set(steamId, pending)
    }
    const { items, total } = await pending
    return NextResponse.json({ items, total })

  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private") {
      const listingsClosed = await cancelActiveListingsForSeller(steamId)
      if (listingsClosed > 0) publishListingsChanged()
      return NextResponse.json({ error: "private", items: [], listingsClosed })
    }
    if (msg.startsWith("steam_")) {
      if (forceLive) {
        const retryAfterSeconds = msg === "steam_429"
          ? Math.ceil(getSteamInventoryRateLimitRemainingMs() / 1000) || undefined
          : undefined
        return NextResponse.json(
          {
            error: msg,
            items: [],
            ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
            snapshotMissingProperties: cached ? !snapshotHasInspectPayload(cached.items) : false,
          },
          { status: msg === "steam_429" ? 429 : 503 },
        )
      }
      const staleRes = await returnStaleIfAny(steamId, msg)
      if (staleRes) return staleRes
      const retryAfterSeconds =
        msg === "steam_429"
          ? Math.ceil(getSteamInventoryRateLimitRemainingMs() / 1000) || undefined
          : undefined
      return NextResponse.json({
        error: msg,
        items: [],
        ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
      })
    }
    if (
      msg === "timeout" ||
      msg.includes("TimeoutError") ||
      msg.includes("aborted") ||
      msg.includes("ETIMEDOUT")
    ) {
      const staleRes = await returnStaleIfAny(steamId, "timeout")
      if (staleRes) return staleRes
      return NextResponse.json({ error: "timeout", items: [] })
    }
    console.error("Inventory fetch error:", e)
    const staleRes = await returnStaleIfAny(steamId, "fetch_failed")
    if (staleRes) return staleRes
    return NextResponse.json({ error: "fetch_failed", items: [] })
  }
}
