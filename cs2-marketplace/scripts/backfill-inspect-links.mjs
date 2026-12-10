#!/usr/bin/env node
/**
 * Rebuild inspect links from inventory snapshots already stored on this machine.
 * Makes no Steam request.
 *
 *   node --experimental-strip-types --import ./scripts/register-ts-hooks.mjs scripts/backfill-inspect-links.mjs --dry-run
 *   node --experimental-strip-types --import ./scripts/register-ts-hooks.mjs scripts/backfill-inspect-links.mjs
 */
import { loadEnvFiles, patchListingInspectFields, readStoredListings, readStoredSnapshots } from "./data-store.mjs"

function maskId(value) {
  const id = String(value ?? "")
  if (id.length < 8) return "****"
  return `${id.slice(0, 4)}…${id.slice(-4)}`
}

function linkLabel(link) {
  if (!link) return "unchanged"
  if (link.startsWith("steam://run/730//+csgo_econ_action_preview")) return "steam://run/730//+csgo_econ_action_preview + certificate"
  if (link.startsWith("steam://rungame/730/")) return "steam://rungame/730/…csgo_econ_action_preview"
  return "inspect link"
}

await loadEnvFiles()
if (!process.env.DATABASE_URL?.trim()) {
  console.log("DATABASE_URL is not set. Using the JSON files in data/.")
}
const dryRun = process.argv.includes("--dry-run")
const { planInspectBackfill } = await import("../lib/inspect-backfill.ts")
const listingStore = await readStoredListings()
const snapshotStore = await readStoredSnapshots()
const snapshots = new Map(Object.entries(snapshotStore.snapshots))
const plan = planInspectBackfill(listingStore.listings, snapshots)

console.log(`source listings: ${listingStore.source}`)
console.log(`source snapshots: ${snapshotStore.source}`)
console.log(dryRun ? "dry-run: no writes" : "writing listing updates")

if (plan.sellersMissingCertificate.length > 0) {
  console.log("")
  console.log("MISSING: one or more stored snapshots have no asset properties.")
  console.log("What is missing: property 6 (Item Certificate) and the Inspect action template.")
  console.log("A successful live Steam fetch is required before those listings can get an inspect link.")
  console.log("Sellers: " + plan.sellersMissingCertificate.map(maskId).join(", "))
  console.log("After Steam answers, run scripts/force-live-refresh.mjs and then this script again.")
}

console.log("")
for (const update of plan.updates) {
  const bits = [`listing ${update.listingId}`, `seller ${maskId(update.sellerId)}`, `asset ${update.assetId}`]
  if (update.name) bits.push(update.name)
  if (update.inspectLink) bits.push(`inspect ${linkLabel(update.inspectLink)}`)
  if (update.float != null) bits.push(`float ${update.float}`)
  if (update.patternSeed != null) bits.push(`pattern ${update.patternSeed}`)
  console.log(`${dryRun ? "would update" : "updated"} ${bits.join(" | ")}`)
}
for (const skip of plan.skipped) {
  console.log(`skipped ${skip.listingId} | seller ${maskId(skip.sellerId)} | asset ${skip.assetId} | ${skip.reason}`)
}

if (!dryRun && plan.updates.length > 0) {
  const written = await patchListingInspectFields(plan.updates)
  console.log(`wrote ${plan.updates.length} listing(s) to ${written}`)
}

console.log("")
console.log(`updated ${plan.updates.length}, skipped ${plan.skipped.length}`)
process.exit(0)
