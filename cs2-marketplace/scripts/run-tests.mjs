#!/usr/bin/env node
import test from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { spawnSync } from "node:child_process"
import { register } from "node:module"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
register(pathToFileURL(join(root, "scripts/ts-resolve.mjs")).href)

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
  assert.equal(fx.formatCompactPrice(21042.39, "USD"), "$457.44")
  const skins = await import(pathToFileURL(join(root, "lib/skins.ts")).href)
  assert.equal(skins.formatUSD(3.3), "$3.30")
  assert.equal(skins.formatUSD(1288.6), "$1,288.60")
  fx.setDisplayFx("USD", { TRY: 1, USD: 1 })
  assert.equal(fx.formatTryAmount(3.3, "USD"), "$3.30")
  assert.equal(fx.formatTryAmount(1288.6, "USD"), "$1,288.60")
  fx.setDisplayFx("TRY", { TRY: 1 })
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

test("listing ownership uses a snapshot or a stored listing without calling Steam", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/listing-ownership.ts")).href)
  const route = readFileSync(join(root, "app/api/listings/route.ts"), "utf8")
  assert.match(route, /verifyListingOwnership/)
  assert.doesNotMatch(route, /skipCache/)
  const now = 1_700_000_000_000
  const assetId = "54536438119"
  let calls = 0
  const boom = async () => {
    calls += 1
    throw new Error("steam called")
  }

  const fromSnapshot = await mod.resolveListingOwnership({
    now,
    assetId,
    snapshot: { fetchedAt: now - 5 * 60_000, assetIds: [assetId] },
    storedAssetIds: [],
  }, boom)
  assert.equal(fromSnapshot.ok, true)
  assert.equal(fromSnapshot.source, "snapshot")

  const republish = await mod.resolveListingOwnership({
    now,
    assetId,
    snapshot: null,
    storedAssetIds: [assetId],
  }, boom)
  assert.equal(republish.ok, true)
  assert.equal(republish.source, "listing")

  const stillCached = await mod.resolveListingOwnership({
    now,
    assetId,
    snapshot: { fetchedAt: now - 30 * 60_000, assetIds: [assetId] },
    storedAssetIds: [],
  }, boom)
  assert.equal(stillCached.ok, true)
  assert.equal(stillCached.source, "snapshot")
  assert.equal(calls, 0)

  const tradedAway = await mod.resolveListingOwnership({
    now,
    assetId,
    snapshot: { fetchedAt: now - 60_000, assetIds: [] },
    storedAssetIds: [assetId],
  }, boom)
  assert.equal(tradedAway.ok, false)
  assert.equal(tradedAway.error, "not_found")
  assert.equal(calls, 0)

  const needsLive = await mod.resolveListingOwnership({
    now,
    assetId,
    snapshot: { fetchedAt: now - 2 * 60_000, assetIds: [assetId], inspectReady: false },
    storedAssetIds: [assetId],
  }, async () => {
    calls += 1
    return new Set([assetId])
  })
  assert.equal(needsLive.ok, true)
  assert.equal(needsLive.source, "steam")
  assert.equal(calls, 1)

  const fetched = await mod.resolveListingOwnership({
    now,
    assetId,
    snapshot: { fetchedAt: now - 11 * 60_000, assetIds: ["other"] },
    storedAssetIds: [],
  }, async () => new Set([assetId]))
  assert.equal(fetched.ok, true)
  assert.equal(fetched.source, "steam")
})

test("steam community requests use the user-agent Steam accepts from Node", async () => {
  const inventory = await import(pathToFileURL(join(root, "lib/steam-community-inventory.ts")).href)
  const headers = inventory.steamCommunityRequestHeaders("76561198000000000")
  assert.equal(headers["User-Agent"], "curl/8.5.0")
  assert.equal(headers["Accept-Language"], "*")
  assert.equal(headers.Accept.includes("application/json"), true)
  assert.equal(JSON.stringify(headers).includes("Chrome"), false)
  assert.equal(JSON.stringify(headers).includes("en-US"), false)
  assert.equal("Cookie" in headers, false)
  const gateSource = readFileSync(join(root, "lib/steam-inventory-gate.ts"), "utf8")
  assert.match(gateSource, /STEAM_PAGE_INTERVAL_MS = 1_000/)
})

test("steam inventory backoff waits on 429 and honors Retry-After", async () => {
  const gate = await import(pathToFileURL(join(root, "lib/steam-inventory-gate.ts")).href)
  assert.equal(gate.parseRetryAfterMs("120", 0), 120_000)
  assert.equal(gate.backoffDelayMs(0, undefined, () => 0), 1_000)
  assert.equal(gate.backoffDelayMs(1, undefined, () => 0), 2_000)
  assert.ok(gate.backoffDelayMs(0, 100, () => 0) >= 750)

  const limiter = gate.createSteamInventoryLimiter({
    random: () => 0,
    maxInlineWaitMs: 5_000,
    maxAttempts: 3,
    sellerIntervalMs: 0,
    pageIntervalMs: 0,
  })
  let calls = 0
  const sleeps = []
  const result = await limiter.run({
    steamId: "seller",
    cacheKey: "seller:retry",
    now: () => 1_000_000,
    sleep: async (ms) => { sleeps.push(ms) },
    perform: async () => {
      calls += 1
      if (calls === 1) throw new gate.SteamRetryableError(429, 1_000)
      return "ok"
    },
  })
  assert.equal(result, "ok")
  assert.equal(calls, 2)
  assert.deepEqual(sleeps, [1_000])

  const blocked = gate.createSteamInventoryLimiter({
    random: () => 0,
    maxInlineWaitMs: 2_000,
    sellerIntervalMs: 0,
  })
  let blockedCalls = 0
  await assert.rejects(
    () => blocked.run({
      steamId: "seller",
      cacheKey: "seller:block",
      now: () => 1_000_000,
      sleep: async () => { throw new Error("tight loop") },
      perform: async () => {
        blockedCalls += 1
        throw new gate.SteamRetryableError(429, 120_000)
      },
    }),
    (error) => error instanceof gate.SteamInventoryRateLimitError && error.retryAfterSeconds === 120,
  )
  assert.equal(blockedCalls, 1)
  assert.equal(blocked.remainingMs(1_000_000), 120_000)

  const cached = gate.createSteamInventoryLimiter({ sellerIntervalMs: 0, cacheMs: 60_000 })
  let cacheCalls = 0
  const load = () => cached.run({
    steamId: "seller",
    cacheKey: "seller:cache",
    now: () => 5_000,
    sleep: async () => {},
    perform: async () => {
      cacheCalls += 1
      return "page"
    },
  })
  assert.equal(await load(), "page")
  assert.equal(await load(), "page")
  assert.equal(cacheCalls, 1)
})

test("steam limit message names the wait and the typed price is kept", async () => {
  const errors = await import(pathToFileURL(join(root, "lib/listing-errors.ts")).href)
  const i18n = readFileSync(join(root, "lib/i18n.tsx"), "utf8")
  assert.match(i18n, /Steam is limiting requests, please try again in about \{minutes\} minutes/)
  const t = (key, vars) => {
    if (key === "listings.errorSteamLimited") {
      return `Steam is limiting requests, please try again in about ${vars.minutes} minutes`
    }
    return key
  }
  assert.equal(
    errors.listingErrorMessage("steam_rate_limited", t, { retryAfterSeconds: 90 }).title,
    "Steam is limiting requests, please try again in about 2 minutes",
  )
  const opened = errors.nextListingPriceDraft("asset-1", null, 171.12)
  assert.equal(opened.price, "171.12")
  const kept = errors.nextListingPriceDraft("asset-1", opened.assetId, 99)
  assert.equal(kept.price, null)
  assert.equal(errors.nextListingPriceDraft(null, kept.assetId, 171.12).price, "")
})

test("inspect backfill uses the stored certificate and skips a snapshot that lacks one", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/inspect-backfill.ts")).href)
  const seller = "76561198000000000"
  const assetId = "54536438119"
  const certificate = "AABBCCDD1122"
  const ready = mod.planInspectBackfill(
    [{ id: "listing-1", sellerId: seller, assetId, status: "active", marketHashName: "AK-47 | Ice Coaled (Field-Tested)" }],
    new Map([[seller, { items: [{
      assetId,
      assetProperties: [
        { propertyid: 1, int_value: "973" },
        { propertyid: 2, float_value: "0.246803984" },
        { propertyid: 6, string_value: certificate },
      ],
    }] }]]),
  )
  assert.equal(ready.updates.length, 1)
  assert.equal(ready.updates[0].inspectLink, `steam://run/730//+csgo_econ_action_preview%20${certificate}`)
  assert.equal(ready.updates[0].float, 0.246803984)
  assert.equal(ready.updates[0].patternSeed, 973)
  assert.equal(ready.sellersMissingCertificate.length, 0)

  const missing = mod.planInspectBackfill(
    [{ id: "listing-2", sellerId: seller, assetId, status: "active" }],
    new Map([[seller, { items: [{ assetId, exterior: "Field-Tested", hasFloat: true }] }]]),
  )
  assert.equal(missing.updates.length, 0)
  assert.match(missing.skipped[0].reason, /property 6 item certificate/)
  assert.match(missing.skipped[0].reason, /live Steam fetch is required/)
  assert.deepEqual(missing.sellersMissingCertificate, [seller])

  const merged = mod.applySteamInspectToSnapshotItems(
    seller,
    [{ assetId, name: "AK-47 | Ice Coaled", exterior: "Field-Tested" }],
    [{
      assetid: assetId,
      classid: "1",
      instanceid: "2",
      asset_properties: [{ propertyid: 6, string_value: certificate }, { propertyid: 2, float_value: "0.2468" }],
    }],
    [{ classid: "1", instanceid: "2", actions: [{ link: "steam://run/730//+csgo_econ_action_preview%20%propid:6%" }] }],
  )
  assert.equal(merged[0].name, "AK-47 | Ice Coaled")
  assert.equal(merged[0].inspectLink, `steam://run/730//+csgo_econ_action_preview%20${certificate}`)
  assert.equal(merged[0].float, 0.2468)
  assert.equal(mod.snapshotHasInspectPayload(merged), true)
  assert.equal(mod.snapshotHasInspectPayload([{ assetId, exterior: "Field-Tested" }]), false)
})

test("hero pool keeps expensive varied weapons and real prices", async () => {
  const mod = await import(pathToFileURL(join(root, "lib/hero-features.ts")).href)
  const skin = (pattern, color = "#eb4b4b") => ({ pattern, image: `https://cdn.example/${pattern}.png`, color })
  const weapons = ["Karambit", "M9 Bayonet", "AK-47", "AWP", "Glock-18", "USP-S", "MP7", "Nova", "Sport Gloves", "Butterfly Knife", "Desert Eagle", "M4A4"]
  const catalog = {}
  const quotes = new Map()
  weapons.forEach((weapon, index) => {
    catalog[weapon] = {
      base: null,
      skins: [skin("Alpha", weapon === "Sport Gloves" ? "#112233" : "#eb4b4b"), skin("Beta")],
    }
    quotes.set(`${weapon}|Alpha`, 1000 - index)
    quotes.set(`${weapon}|Beta`, 500 - index)
    quotes.set(`${weapon}|Gamma`, 100 - index)
  })
  catalog.Sticker = { base: null, skins: [skin("Howl")] }
  catalog.Case = { base: null, skins: [skin("Glove Case")] }
  quotes.set("Sticker|Howl", 9000)
  quotes.set("Case|Glove Case", 8000)

  const listings = [
    { type: "Karambit", title: "Alpha", img: "https://cdn.example/live.png", price: 50, rarity: "covert", marketHashName: "★ Karambit | Alpha (Factory New)", listingId: "live-cheap" },
    { type: "AWP", title: "Alpha", img: "https://cdn.example/awp.png", price: 4000, rarity: "covert", marketHashName: "AWP | Alpha (Minimal Wear)", listingId: "live-awp" },
    { type: "Sticker", title: "Howl", img: "https://cdn.example/sticker.png", price: 9000, rarity: "contraband", listingId: "sticker" },
    { type: "Agent", title: "Sir Bloody", img: "https://cdn.example/agent.png", price: 7000, rarity: "covert", listingId: "agent" },
    { type: "Music Kit", title: "Splash", img: "https://cdn.example/music.png", price: 6000, rarity: "covert", listingId: "music" },
    { type: "AK-47", title: "Blank", img: "/placeholder.svg", price: 5000, rarity: "covert", listingId: "blank" },
    { type: "Nomad Knife", title: "Emerald", img: "https://cdn.example/nomad.png", price: 5000, rarity: "covert", listingId: "nomad" },
  ]

  const pool = mod.collectHeroCandidates({
    listings,
    catalog,
    quote: (weapon, item) => quotes.get(`${weapon}|${item.pattern}`) ?? null,
  })

  assert.ok(pool.length >= 12 && pool.length <= 20)
  const perWeapon = new Map()
  for (const item of pool) {
    perWeapon.set(item.weapon, (perWeapon.get(item.weapon) ?? 0) + 1)
    assert.ok(item.price > 0)
    assert.notEqual(item.image, "/placeholder.svg")
    assert.ok(!/sticker|agent|music|case/i.test(item.weapon))
  }
  for (const count of perWeapon.values()) assert.ok(count <= 2)

  const karambit = pool.find((item) => item.id === "karambit | alpha")
  assert.equal(karambit.priceKind, "live")
  assert.equal(karambit.price, 50)
  assert.equal(karambit.listingId, "live-cheap")

  const awp = pool.find((item) => item.id === "awp | alpha")
  assert.equal(awp.priceKind, "live")
  assert.equal(awp.price, 4000)
  assert.equal(awp.listingId, "live-awp")

  const nomad = pool.find((item) => item.listingId === "nomad")
  assert.equal(nomad.priceKind, "live")
  assert.equal(nomad.price, 5000)
  assert.equal(nomad.name, "Nomad Knife | Emerald")

  const gloves = pool.find((item) => item.id === "sport gloves | alpha")
  assert.equal(gloves.glow, mod.HERO_NEUTRAL_GLOW)
  assert.equal(gloves.priceKind, "ref")
  assert.equal(gloves.price, 992)

  const once = mod.shuffleHeroPool(pool, 42)
  const twice = mod.shuffleHeroPool(pool, 42)
  assert.deepEqual(once.map((item) => item.id), twice.map((item) => item.id))
  assert.equal(pool.length, once.length)

  const slides = mod.heroSlidePicks(once)
  assert.equal(slides.length, 4)
  assert.equal(new Set(slides.map((item) => item.id)).size, 4)

  assert.deepEqual(mod.heroSlidePicks([]), [])
  assert.deepEqual(mod.heroSlidePicks(["a"]).length, 4)
  const pair = mod.heroSlidePicks(["a", "b"])
  const trio = mod.heroSlidePicks(["a", "b", "c"])
  for (const picks of [pair, trio]) {
    for (let i = 0; i < picks.length; i++) {
      assert.notEqual(picks[i], picks[(i + 1) % picks.length])
    }
  }
})

test("nowpayments signature, credit once, and deposit limits", async () => {
  const np = await import(pathToFileURL(join(root, "lib/nowpayments.ts")).href)
  const settle = await import(pathToFileURL(join(root, "lib/deposit-settle.ts")).href)
  const store = await import(pathToFileURL(join(root, "lib/deposits-store.ts")).href)

  const body = {
    payment_status: "finished",
    order_id: "ord_test",
    fee: { serviceFee: 1, currency: "btc" },
  }
  const sorted = JSON.stringify({
    fee: { currency: "btc", serviceFee: 1 },
    order_id: "ord_test",
    payment_status: "finished",
  })
  const good = createHmac("sha512", "ipn-secret").update(sorted).digest("hex")
  assert.equal(np.verifyNowpaymentsSignature(body, good, "ipn-secret"), true)
  assert.equal(np.verifyNowpaymentsSignature(body, good, "other-secret"), false)
  assert.equal(np.verifyNowpaymentsSignature({ ...body, order_id: "ord_tampered" }, good, "ipn-secret"), false)
  assert.equal(np.verifyNowpaymentsSignature(body, null, "ipn-secret"), false)
  assert.equal(np.verifyNowpaymentsSignature(body, "abcd", "ipn-secret"), false)

  assert.equal(settle.validateDepositAmount(10, { minUsd: 5, maxUsd: 2000 }), "ok")
  assert.equal(settle.validateDepositAmount(0, { minUsd: 5, maxUsd: 2000 }), "invalid")
  assert.equal(settle.validateDepositAmount(10.555, { minUsd: 5, maxUsd: 2000 }), "invalid")
  assert.equal(settle.validateDepositAmount(4, { minUsd: 5, maxUsd: 2000 }), "below_minimum")
  assert.equal(settle.validateDepositAmount(6, { minUsd: 5, maxUsd: 2000, providerMinUsd: 8 }), "below_minimum")
  assert.equal(settle.validateDepositAmount(2500, { minUsd: 5, maxUsd: 2000 }), "above_maximum")

  const saved = {
    NOWPAYMENTS_ENABLED: process.env.NOWPAYMENTS_ENABLED,
    NOWPAYMENTS_API_KEY: process.env.NOWPAYMENTS_API_KEY,
    NOWPAYMENTS_IPN_SECRET: process.env.NOWPAYMENTS_IPN_SECRET,
    NOWPAYMENTS_SANDBOX: process.env.NOWPAYMENTS_SANDBOX,
  }
  try {
    delete process.env.NOWPAYMENTS_ENABLED
    delete process.env.NOWPAYMENTS_API_KEY
    delete process.env.NOWPAYMENTS_IPN_SECRET
    delete process.env.NOWPAYMENTS_SANDBOX
    assert.equal(np.nowpaymentsConfig().ready, false)
    assert.equal(np.nowpaymentsConfig().sandbox, true)
    process.env.NOWPAYMENTS_ENABLED = "true"
    assert.equal(np.nowpaymentsConfig().ready, false)
    process.env.NOWPAYMENTS_API_KEY = "test-key"
    process.env.NOWPAYMENTS_IPN_SECRET = "test-secret"
    assert.equal(np.nowpaymentsConfig().ready, true)
    assert.equal(np.nowpaymentsConfig().baseUrl, np.NOWPAYMENTS_SANDBOX_API)
    process.env.NOWPAYMENTS_SANDBOX = "false"
    assert.equal(np.nowpaymentsConfig().baseUrl, np.NOWPAYMENTS_PRODUCTION_API)
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value == null) delete process.env[key]
      else process.env[key] = value
    }
  }

  const fx = await import(pathToFileURL(join(root, "lib/fx-rate.ts")).href)
  const display = await import(pathToFileURL(join(root, "lib/display-fx.ts")).href)
  const money = await import(pathToFileURL(join(root, "lib/money.ts")).href)
  const sampleRate = 45.96
  const expectedTry = fx.walletTryFromUsd(10, 1 / sampleRate)
  assert.equal(expectedTry, 459.6)

  store.useMemoryDepositStore()
  let credits = 0
  let balance = 0
  store.setDepositCreditForTests(async (_steamId, amountTry) => {
    credits += 1
    balance = money.roundMoney(balance + amountTry)
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
  fx.setLiveFxForTests({ tryPerUsd: sampleRate })
  try {
    const row = await store.insertDeposit("76561198000000000", 10)
    const finished = {
      payment_id: "99",
      payment_status: "finished",
      pay_amount: 1,
      actually_paid: 1,
      price_amount: 10,
      order_id: row.orderId,
    }
    const [first, second] = await Promise.all([
      store.applyProviderPayment(row.orderId, finished),
      store.applyProviderPayment(row.orderId, finished),
    ])
    const third = await store.applyProviderPayment(row.orderId, finished)
    assert.equal(credits, 1)
    const saved = [first, second, third].map((item) => item.deposit).find((item) => item?.credited)
    assert.equal(saved.creditedAmount, expectedTry)
    assert.equal(saved.creditedUsd, 10)
    assert.equal(saved.fxRate, sampleRate)
    assert.equal(balance, saved.creditedAmount)
    assert.equal(display.formatTryAmount(balance, "TRY"), display.formatTryAmount(saved.creditedAmount, "TRY"))

    fx.setLiveFxForTests(null)
    const missing = await store.insertDeposit("76561198000000000", 10)
    const missingResult = await store.applyProviderPayment(missing.orderId, {
      ...finished,
      payment_id: "missing-rate",
      order_id: missing.orderId,
    })
    assert.equal(credits, 1)
    assert.equal(missingResult.fxPending, true)
    assert.equal(missingResult.deposit.credited, false)
    assert.equal(missingResult.deposit.status, "needs_review")
    assert.equal(missingResult.deposit.creditedUsd, 10)
    assert.equal(missingResult.deposit.fxRate, null)

    fx.setLiveFxForTests({ tryPerUsd: sampleRate, quotedAt: Date.now() - fx.FX_MAX_AGE_MS - 1000 })
    const stale = await store.insertDeposit("76561198000000000", 10)
    const staleResult = await store.applyProviderPayment(stale.orderId, {
      ...finished,
      payment_id: "stale-rate",
      order_id: stale.orderId,
    })
    assert.equal(credits, 1)
    assert.equal(staleResult.deposit.credited, false)
    assert.equal(staleResult.deposit.fxPending, true)

    fx.setLiveFxForTests({ tryPerUsd: sampleRate })
    const retried = await store.settleFxPending(missing.id)
    assert.equal(credits, 2)
    assert.equal(retried.creditedAmount, expectedTry)
    assert.equal(balance, money.roundMoney(expectedTry * 2))
    assert.equal(display.formatTryAmount(balance, "TRY"), display.formatTryAmount(money.roundMoney(expectedTry * 2), "TRY"))

    const partial = await store.insertDeposit("76561198000000000", 10)
    const partialResult = await store.applyProviderPayment(partial.orderId, {
      payment_id: "100",
      payment_status: "partially_paid",
      pay_amount: 1,
      actually_paid: 0.4,
      order_id: partial.orderId,
    })
    assert.equal(credits, 2)
    assert.equal(partialResult.deposit.status, "needs_review")
    assert.equal(partialResult.deposit.credited, false)

    for (const status of ["failed", "expired"]) {
      const other = await store.insertDeposit("76561198000000000", 10)
      const result = await store.applyProviderPayment(other.orderId, {
        payment_id: status,
        payment_status: status,
        order_id: other.orderId,
      })
      assert.equal(result.deposit.credited, false)
      assert.equal(result.deposit.status, status)
    }
    assert.equal(credits, 2)

    const refund = settle.planDepositUpdate(partialResult.deposit, { payment_status: "refunded" }, Date.now())
    const creditedRow = { ...partialResult.deposit, credited: true, creditedAmount: 10, status: "finished" }
    const refunded = settle.planDepositUpdate(creditedRow, { payment_status: "refunded" }, Date.now())
    assert.equal(refund.creditUsd, null)
    assert.equal(refunded.creditUsd, null)
    assert.equal(refunded.next.status, "needs_review")
    assert.equal(refunded.next.credited, true)
  } finally {
    store.setDepositCreditForTests(null)
    fx.clearLiveFxForTests()
  }
})

test("search normalizer matches shorthand, prefixes, and StatTrak names", async () => {
  const search = await import(pathToFileURL(join(root, "lib/search.ts")).href)
  const ice = "StatTrak™ AK-47 | Ice Coaled"
  const plain = "AK-47 | Ice Coaled"
  const knife = "★ Butterfly Knife | Fade"
  const awp = "AWP | Dragon Lore"
  const m4s = "M4A1-S | Printstream"
  const m4a4 = "M4A4 | Howl"
  const usp = "USP-S | Kill Confirmed"
  const deagle = "Desert Eagle | Blaze"
  const kara = "★ Karambit | Doppler"
  const gloves = "Sport Gloves | Hedge Maze"
  const wraps = "Hand Wraps | Cobalt Skulls"
  const akoben = "Galil AR | Akoben"

  for (const query of ["ak47", "ak 47", "AK-47", "ak-47"]) {
    assert.equal(search.matchesSearch(query, plain), true, query)
    assert.equal(search.matchesSearch(query, ice), true, query)
  }
  assert.equal(search.matchesSearch("ice coaled ak", plain), true)
  assert.equal(search.matchesSearch("coaled ice", ice), true)
  assert.equal(search.matchesSearch("ak", akoben), false)
  assert.equal(search.matchesSearch("butterfly fade", knife), true)
  assert.equal(search.matchesSearch("bfk fade", knife), true)
  assert.equal(search.matchesSearch("awp dragon", awp), true)
  assert.equal(search.matchesSearch("m4a1s", m4s), true)
  assert.equal(search.matchesSearch("m4a1s", m4a4), false)
  assert.equal(search.matchesSearch("m4", m4s), true)
  assert.equal(search.matchesSearch("m4", m4a4), true)
  assert.equal(search.matchesSearch("m4a1", m4s), true)
  assert.equal(search.matchesSearch("m4a1", m4a4), true)
  assert.equal(search.matchesSearch("usp", usp), true)
  assert.equal(search.matchesSearch("deagle", deagle), true)
  assert.equal(search.matchesSearch("kara", kara), true)
  assert.equal(search.matchesSearch("karambit", kara), true)
  assert.equal(search.matchesSearch("gloves", gloves), true)
  assert.equal(search.matchesSearch("gloves", wraps), true)
  assert.equal(search.matchesSearch("st", ice), true)
  assert.equal(search.matchesSearch("st", plain), false)
  assert.equal(search.matchesSearch("stattrak ice", ice), true)
  assert.equal(search.matchesSearch("souvenir dragon", "Souvenir AWP | Dragon Lore"), true)
  assert.ok(search.scoreSearch("AK-47", "AK-47") > search.scoreSearch("AK-47", plain))
  assert.ok(search.scoreSearch("AK-47", plain) > 0)

  const suggestions = search.collectSearchSuggestions([
    { id: "a", name: "AK-47 | Ice Coaled (Field-Tested)", type: "AK-47", price: 120, img: "/a.png" },
    { id: "b", name: "AK-47 | Ice Coaled (Factory New)", type: "AK-47", price: 80, img: "/b.png" },
    { id: "c", name: "AWP | Dragon Lore (Minimal Wear)", type: "AWP", price: 900, img: "/c.png" },
  ], "ak47")
  assert.equal(suggestions.length, 1)
  assert.equal(suggestions[0].price, 80)
  assert.equal(suggestions[0].name, "AK-47 | Ice Coaled")
})

test("wishlist add and remove are idempotent", async () => {
  const wishlist = await import(pathToFileURL(join(root, "lib/wishlist.ts")).href)
  const added = wishlist.addWishlistId([], "listing-1")
  assert.deepEqual(added, ["listing-1"])
  assert.equal(wishlist.addWishlistId(added, "listing-1"), added)
  const both = wishlist.addWishlistId(added, "listing-2")
  assert.deepEqual(both, ["listing-1", "listing-2"])
  const removed = wishlist.removeWishlistId(both, "listing-1")
  assert.deepEqual(removed, ["listing-2"])
  assert.equal(wishlist.removeWishlistId(removed, "listing-1"), removed)
  const toggled = wishlist.toggleWishlistId(removed, "listing-2")
  assert.equal(toggled.added, false)
  assert.deepEqual(toggled.ids, [])
  const again = wishlist.toggleWishlistId(toggled.ids, "listing-2")
  assert.equal(again.added, true)
  assert.deepEqual(again.ids, ["listing-2"])
})

test("logged-in wishlist add, duplicate add, and remove persist per user", async () => {
  const store = await import(pathToFileURL(join(root, "lib/user-store.ts")).href)
  const session = await import(pathToFileURL(join(root, "lib/session.ts")).href)
  const steamId = "76561198999900077"
  const listingId = "listing-wish-api"
  const base = process.env.SKINAPEX_TEST_BASE || "http://127.0.0.1:3456"
  const token = session.signSession({ steamId, steamName: "Wish Test", steamAvatar: null })
  const cookie = `skx_session=${token}`

  const saved = await store.updateUserData(steamId, { wishlistListingIds: [listingId] })
  assert.deepEqual(saved.wishlistListingIds, [listingId])
  const duplicate = await store.updateUserData(steamId, { wishlistListingIds: [listingId, listingId] })
  assert.deepEqual(duplicate.wishlistListingIds, [listingId])
  assert.deepEqual((await store.getUserData(steamId)).wishlistListingIds, [listingId])
  const removed = await store.updateUserData(steamId, { wishlistListingIds: [] })
  assert.deepEqual(removed.wishlistListingIds, [])
  assert.deepEqual((await store.getUserData(steamId)).wishlistListingIds, [])

  let live = false
  try {
    const ping = await fetch(`${base}/api/auth/session`, { headers: { cookie } })
    if (ping.ok) {
      const body = await ping.json()
      live = body.loggedIn === true
    }
  } catch {
    live = false
  }
  if (!live) return

  const patch = (ids) => fetch(`${base}/api/user-data`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ wishlistListingIds: ids }),
  })
  let res = await patch([listingId])
  assert.equal(res.status, 200)
  assert.deepEqual((await res.json()).data.wishlistListingIds, [listingId])
  res = await patch([listingId, listingId])
  assert.equal(res.status, 200)
  assert.deepEqual((await res.json()).data.wishlistListingIds, [listingId])
  res = await patch([])
  assert.equal(res.status, 200)
  assert.deepEqual((await res.json()).data.wishlistListingIds, [])
  const again = await fetch(`${base}/api/user-data`, { headers: { cookie } })
  assert.equal(again.status, 200)
  assert.deepEqual((await again.json()).data.wishlistListingIds, [])
})

test("santa hat shows from December 1 through January 6", async () => {
  const hat = await import(pathToFileURL(join(root, "lib/seasonal-hat.ts")).href)
  const on = (y, m, d) => hat.isSantaHatSeason(new Date(y, m, d))
  assert.equal(on(2026, 10, 30), false)
  assert.equal(on(2026, 11, 1), true)
  assert.equal(on(2026, 11, 11), true)
  assert.equal(on(2026, 11, 31), true)
  assert.equal(on(2027, 0, 1), true)
  assert.equal(on(2027, 0, 6), true)
  assert.equal(on(2027, 0, 7), false)
  assert.equal(hat.seasonalHatMode("auto"), "auto")
  assert.equal(hat.seasonalHatMode("on"), "on")
  assert.equal(hat.seasonalHatMode("off"), "off")
  assert.equal(hat.seasonalHatMode("nope"), "auto")
  assert.equal(hat.showSeasonalHat(new Date(2026, 6, 1), "on"), true)
  assert.equal(hat.showSeasonalHat(new Date(2026, 11, 11), "off"), false)
  assert.equal(hat.showSeasonalHat(new Date(2026, 11, 11), "auto"), true)
  assert.equal(hat.showSeasonalHat(new Date(2026, 6, 1), "auto"), false)
})
