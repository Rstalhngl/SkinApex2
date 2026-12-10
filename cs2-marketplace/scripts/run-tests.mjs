#!/usr/bin/env node
import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { spawnSync } from "node:child_process"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")

test("checkout errors handle item_not_deposited", () => {
  const src = readFileSync(join(root, "lib/checkout-errors.ts"), "utf8")
  assert.match(src, /case "item_not_deposited"/)
  assert.match(src, /checkout\.itemNotDeposited/)
})

test("listing errors handle item_not_deposited", () => {
  const src = readFileSync(join(root, "lib/listing-errors.ts"), "utf8")
  assert.match(src, /case "item_not_deposited"/)
  assert.match(src, /listings\.errorNotDeposited/)
})

test("en/tr i18n keys stay aligned for core checkout keys", () => {
  const src = readFileSync(join(root, "lib/i18n.tsx"), "utf8")
  const enBlock = src.split("const tr: Dict")[0]
  const trBlock = src.split("const tr: Dict")[1]?.split("const de: Dict")[0] ?? ""

  for (const key of [
    "checkout.itemNotDeposited",
    "listings.errorNotDeposited",
    "orders.botDelivery",
    "admin.moderationTitle",
    "empty.noListings",
  ]) {
    assert.match(enBlock, new RegExp(`"${key.replace(".", "\\.")}"`))
    assert.match(trBlock, new RegExp(`"${key.replace(".", "\\.")}"`))
  }
})

test("production checklist script runs", () => {
  const res = spawnSync(
    process.execPath,
    ["scripts/check-production.mjs"],
    {
      cwd: root,
      env: { ...process.env, NODE_ENV: "development" },
      encoding: "utf8",
    },
  )
  assert.equal(res.status, 0, res.stderr || res.stdout)
  assert.match(res.stdout, /Preflight passed/)
})

test("email subjects cover all notification fixtures", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/email-subjects.ts")).href)
  for (const fixture of mod.NOTIFICATION_MESSAGE_FIXTURES) {
    const subject = mod.buildEmailSubject(fixture.type, fixture.message)
    assert.ok(
      subject.includes(fixture.expectedSubjectIncludes),
      `type=${fixture.type} message=${fixture.message.slice(0, 40)}… subject=${subject}`,
    )
  }
})

test("admin email subjects avoid generic fallback for known alerts", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/email-subjects.ts")).href)
  const withdraw = mod.buildAdminEmailSubject("Yeni para çekme talebi: 750 TL — TR12 (76561198)")
  assert.match(withdraw, /750 TL/)
  assert.doesNotMatch(withdraw, /SkinApex admin uyarısı/)
})

test("steam inventory pagination reads more_items", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/steam-community-inventory.ts")).href)
  assert.equal(mod.inventoryPageHasMore({ more_items: 1 }), true)
  assert.equal(mod.inventoryPageHasMore({ more_items: true }), true)
  assert.equal(mod.inventoryPageHasMore({ more: 1 }), true)
  assert.equal(mod.inventoryPageHasMore({ more_items: 0, more: 0 }), false)
})

test("cart merges local and server listing ids on login", () => {
  const storageSrc = readFileSync(join(root, "lib/cart-storage.ts"), "utf8")
  const resolverSrc = readFileSync(join(root, "lib/cart-resolver.ts"), "utf8")
  const providerSrc = readFileSync(join(root, "components/market-provider.tsx"), "utf8")
  assert.match(storageSrc, /loadCartFromStorage/)
  assert.match(storageSrc, /saveCartToStorage/)
  assert.match(resolverSrc, /mergeCartSkin/)
  assert.match(resolverSrc, /cartFromListingIds/)
  assert.match(providerSrc, /restoreCartForUser/)
  assert.match(providerSrc, /replaceCart/)
  assert.match(resolverSrc, /mergeCartListingIds/)
  assert.match(providerSrc, /mergeCartListingIds/)
  assert.match(providerSrc, /cartFromListingIds\(mergedIds/)
  assert.doesNotMatch(providerSrc, /hydrateCart/)
  assert.doesNotMatch(providerSrc, /syncCartPrices/)
  assert.doesNotMatch(providerSrc, /cartListingIdsRef/)
})

test("category nav sits under the header and filters by weapon", () => {
  const nav = readFileSync(join(root, "components/category-nav.tsx"), "utf8")
  const page = readFileSync(join(root, "components/marketplace.tsx"), "utf8")
  for (const key of ["knife", "glove", "pistol", "rifle", "smg", "heavy", "agent", "sticker", "music"]) {
    assert.match(nav, new RegExp(`"${key}"`))
  }
  assert.doesNotMatch(nav, /nav\.browse"/)
  assert.doesNotMatch(nav, /cursor-default/)
  assert.match(nav, /nav\.browseAll/)
  assert.match(nav, /"knife"/)
  assert.match(nav, /data-weapon-panel/)
  assert.match(nav, /data-weapon-types/)
  assert.match(nav, /WEAPONS_BY_CATEGORY/)
  assert.match(page, /<CategoryNav/)
  assert.match(page, /stickyRef/)
})

test("snow falls only during meteorological winter", async () => {
  const winter = await import(pathToFileURL(join(root, "lib/winter.ts")).href)
  assert.equal(winter.isWinterSeason(new Date(2026, 11, 1)), true)
  assert.equal(winter.isWinterSeason(new Date(2026, 11, 10)), true)
  assert.equal(winter.isWinterSeason(new Date(2027, 0, 15)), true)
  assert.equal(winter.isWinterSeason(new Date(2027, 1, 28)), true)
  assert.equal(winter.isWinterSeason(new Date(2027, 2, 1)), false)
  assert.equal(winter.isWinterSeason(new Date(2026, 10, 30)), false)
  assert.equal(winter.isWinterSeason(new Date(2026, 6, 1)), false)
  const ui = readFileSync(join(root, "components/snowfall.tsx"), "utf8")
  assert.match(ui, /isWinterSeason/)
  assert.match(ui, /pointer-events-none/)
  assert.match(ui, /prefers-reduced-motion/)
})

test("weapon skins sort from most expensive to cheapest", async () => {
  const catalog = await import(pathToFileURL(join(root, "lib/skin-order.ts")).href)
  assert.equal(catalog.compareSkinPrice(10, 2), -8)
  assert.equal(catalog.compareSkinPrice(2, 10), 8)
  assert.equal(catalog.compareSkinPrice(null, 10), 1)
  assert.equal(catalog.compareSkinPrice(10, null), -1)
  assert.equal(catalog.skinLabel({ pattern: "Doppler", phase: "Ruby", image: "", color: "" }), "Doppler (Ruby)")
  assert.deepEqual(catalog.skinMarketNames("Bayonet", { pattern: "Doppler", phase: "Ruby" }), [
    "Bayonet | Doppler Ruby",
    "Bayonet | Doppler (Ruby)",
  ])
  assert.deepEqual(catalog.skinMarketNames("AK-47", { pattern: "Redline" }), ["AK-47 | Redline"])
  assert.ok(catalog.phaseRank("Black Pearl") > catalog.phaseRank("Phase 1"))
  const ui = readFileSync(join(root, "components/category-nav.tsx"), "utf8")
  assert.match(ui, /brightness\(0\)_invert\(1\)/)
  assert.match(ui, /loadWeaponCatalog/)
  assert.match(ui, /data-finish-card/)
  assert.match(ui, /skinQuotePrice/)
  assert.doesNotMatch(ui, /data-type-card="silhouette"/)
  assert.match(ui, /line-clamp-2/)
  assert.match(ui, /formatCompactPrice/)
  assert.match(ui, /data-type-selected/)
  const fx = await import(pathToFileURL(join(root, "lib/display-fx.ts")).href)
  assert.equal(fx.formatCompactPrice(21042.39, "TRY"), "₺21.042")
  fx.setDisplayFx("USD", { TRY: 1, USD: 1 / 46 })
  assert.equal(fx.formatCompactPrice(21042.39, "USD"), "$457")
})

test("charm prices use the souvenir market name and kuruş commission", async () => {
  const prices = readFileSync(join(root, "lib/cs2-api.ts"), "utf8")
  assert.match(prices, /Souvenir Charm \|/)
  assert.match(prices, /getMarketReferencePriceTry/)
  const money = await import(pathToFileURL(join(root, "lib/money.ts")).href)
  assert.equal(money.netAfterCommission(5, 0.07), 4.65)
  assert.equal(money.PLATFORM_COMMISSION, 0.04)
  assert.equal(money.netAfterCommission(100, money.PLATFORM_COMMISSION), 96)
})

test("inspect links only fill Steam's own preview template", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/inspect-link.ts")).href)
  const owner = "76561198000000000"
  const asset = "123456789"
  const template = "steam://rungame/730/76561202255233023/+csgo_econ_action_preview%20S%owner_steamid%A%assetid%D999"
  const link = mod.resolveInspectLink(
    { actions: [{ name: "Inspect in Game...", link: template }] },
    owner,
    asset,
  )
  assert.equal(link, template.replace("%owner_steamid%", owner).replace("%assetid%", asset))
  assert.equal(
    mod.resolveInspectLink(
      { market_actions: [{ name: "Inspect in Game...", link: template.replace("%owner_steamid%", "%listingid%") }] },
      owner,
      asset,
    ),
    undefined,
  )
  assert.equal(mod.resolveInspectLink({ actions: [] }, owner, asset), undefined)
  assert.equal(mod.resolveInspectLink({ actions: [{ name: "Inspect in Game...", link: "https://example.com" }] }, owner, asset), undefined)

  const certificate = "AABBCCDD"
  const current = "steam://run/730//+csgo_econ_action_preview%20%propid:6%"
  assert.equal(
    mod.resolveInspectLink(
      { actions: [{ name: "Inspect in Game...", link: current }] },
      owner,
      asset,
    ),
    undefined,
  )
  assert.equal(
    mod.resolveInspectLink(
      { actions: [{ name: "Inspect in Game...", link: current }], market_actions: [{ name: "Inspect in Game...", link: current }] },
      owner,
      asset,
      [{ propertyid: 6, string_value: certificate }],
    ),
    `steam://run/730//+csgo_econ_action_preview%20${certificate}`,
  )
  assert.equal(mod.isInspectLink(`steam://run/730//+csgo_econ_action_preview%20${certificate}`), true)
  assert.equal(mod.isInspectLink("steam://run/730//+csgo_econ_action_preview%20%propid:6%"), false)

  const inventory = await import(pathToFileURL(join(root, "lib/steam-community-inventory.ts")).href)
  const attached = inventory.attachAssetProperties(
    [{ assetid: asset, classid: "1", instanceid: "2" }],
    [{ assetid: asset, asset_properties: [{ propertyid: 6, string_value: certificate }] }],
  )
  assert.equal(attached[0].asset_properties[0].string_value, certificate)
  const untouched = inventory.attachAssetProperties(
    [{ assetid: asset, asset_properties: [{ propertyid: 2, float_value: "0.2" }] }],
    [{ assetid: asset, asset_properties: [{ propertyid: 6, string_value: certificate }] }],
  )
  assert.equal(untouched[0].asset_properties[0].propertyid, 2)
})
