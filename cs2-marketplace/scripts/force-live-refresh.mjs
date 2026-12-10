#!/usr/bin/env node
/**
 * One live Steam inventory fetch per seller, ignoring snapshot age.
 * Still stops when Steam's Retry-After cooldown is active, and the fetch
 * itself goes through the shared rate-limit queue.
 *
 *   pnpm inspect:refresh
 *   pnpm inspect:refresh --reset-gate
 *   pnpm inspect:refresh <steamId64>
 */
import { loadEnvFiles, readStoredListings, readStoredSnapshots, writeStoredSnapshot } from "./data-store.mjs"

function maskId(value) {
  const id = String(value ?? "")
  if (id.length < 8) return "****"
  return `${id.slice(0, 4)}…${id.slice(-4)}`
}

function safeMessage(value) {
  return String(value ?? "").replace(/\b7656\d{10,}\b/g, (id) => maskId(id))
}

await loadEnvFiles()
process.env.STEAM_INVENTORY_TRACE = "1"
if (!process.env.DATABASE_URL?.trim()) {
  console.log("DATABASE_URL is not set. Using the JSON files in data/.")
}
const { fetchSteamInventoryPage, getSteamInventoryRateLimitRemainingMs, resetSteamInventoryGate } = await import("../lib/steam-community-inventory.ts")
const gateBefore = getSteamInventoryRateLimitRemainingMs()
if (process.argv.includes("--reset-gate")) {
  resetSteamInventoryGate()
  console.log(`rate-limit gate reset. It is stored only in this process's memory, not in a file or the database. Remaining before reset: ${gateBefore}ms. After reset: 0ms. A new process already starts at 0ms, so a cooldown cannot survive until the next pnpm inspect:refresh.`)
} else {
  console.log(`rate-limit gate remaining ${gateBefore}ms. Storage: this process's memory only. No file and no database row. A new process starts at 0ms.`)
}
const { applySteamInspectToSnapshotItems, snapshotHasInspectPayload } = await import("../lib/inspect-backfill.ts")

const explicit = process.argv.slice(2).filter((arg) => !arg.startsWith("--"))
const listingStore = await readStoredListings()
const snapshotStore = await readStoredSnapshots()
const sellers = explicit.length > 0
  ? explicit
  : [...new Set(listingStore.listings.map((listing) => listing.sellerId).filter(Boolean))]

if (sellers.length === 0) {
  console.log("No seller ids on stored listings. Pass a steamId64 argument.")
  process.exit(1)
}

console.log(`snapshots: ${snapshotStore.source}`)
console.log(`sellers to refresh: ${sellers.length} (ids masked)`)

let failures = 0
for (const steamId of sellers) {
  const waitMs = getSteamInventoryRateLimitRemainingMs()
  if (waitMs > 0) {
    const minutes = Math.max(1, Math.ceil(waitMs / 60_000))
    console.log(`seller ${maskId(steamId)} skipped: Steam is limiting requests, try again in about ${minutes} minutes (${Math.ceil(waitMs / 1000)}s)`)
    failures += 1
    break
  }
  try {
    const pages = []
    const first = await fetchSteamInventoryPage(steamId)
    pages.push(first)
    if (first.more && first.lastAssetId) {
      const second = await fetchSteamInventoryPage(steamId, first.lastAssetId)
      pages.push(second)
      if (second.more && second.lastAssetId) pages.push(await fetchSteamInventoryPage(steamId, second.lastAssetId))
    }
    const assets = pages.flatMap((page) => page.assets ?? [])
    const descriptions = pages.flatMap((page) => page.descriptions ?? [])
    const previous = snapshotStore.snapshots[steamId] ?? { items: [], total: 0, fetchedAt: 0 }
    const base = (previous.items ?? []).length > 0
      ? previous.items
      : assets.filter((asset) => asset?.assetid).map((asset) => ({ assetId: String(asset.assetid) }))
    const items = applySteamInspectToSnapshotItems(steamId, base, assets, descriptions)
    const written = await writeStoredSnapshot(steamId, {
      items,
      total: previous.total || items.length,
      fetchedAt: Date.now(),
    })
    const certificates = assets.filter((asset) => asset?.asset_properties?.some((prop) => prop.propertyid === 6 && prop.string_value)).length
    console.log(`seller ${maskId(steamId)} live fetch stored ${assets.length} assets, ${certificates} certificates, snapshot inspect payload ${snapshotHasInspectPayload(items) ? "yes" : "no"} -> ${written}`)
    if (certificates === 0) {
      console.log(`seller ${maskId(steamId)} Steam answered but no property 6 item certificate was in the payload`)
    }
  } catch (error) {
    failures += 1
    const message = error instanceof Error ? error.message : String(error)
    const seconds = typeof error === "object" && error && "retryAfterSeconds" in error
      ? Number(error.retryAfterSeconds)
      : Math.ceil(getSteamInventoryRateLimitRemainingMs() / 1000)
    if (message === "steam_429" || message.startsWith("steam_")) {
      const wait = seconds > 0 ? seconds : 60
      console.log(`seller ${maskId(steamId)} Steam limited the request. Try again in about ${Math.max(1, Math.ceil(wait / 60))} minutes (${wait}s). Nothing was written.`)
      break
    }
    console.log(`seller ${maskId(steamId)} failed: ${safeMessage(message)}. Nothing was written.`)
  }
}

process.exit(failures > 0 ? 1 : 0)
