import { execFile } from "child_process"
import { promisify } from "util"
import { gunzipSync, inflateSync } from "zlib"

const execFileAsync = promisify(execFile)

const PAGE_SIZE = 2000
const STEAM_FETCH_MS = 8_000
const CURL_MAX_TIME_SEC = "8"
const CURL_KILL_MS = 10_000
const MIN_GAP_MS = Number(process.env.STEAM_INVENTORY_GAP_MS) || 0
const PAGE_GAP_MS = Number(process.env.STEAM_INVENTORY_PAGE_GAP_MS) || 250

/**
 * steamcommunity.com answers a normal browser immediately and returns 429
 * for the old "Valve/Steam HTTP Client" agent. Marketplaces use a browser agent.
 */
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

let lastFetchAt = 0
let lastFetchSteamId: string | null = null
let fetchChain: Promise<void> = Promise.resolve()

/** Kept for callers. Inventory loads are not blocked after a single Steam 429. */
export function getSteamInventoryRateLimitRemainingMs(): number {
  return 0
}

/** Serialize Steam Community inventory calls — one IP, strict rate limits. */
async function throttleSteamCommunity(steamId: string, paginationPage: boolean): Promise<void> {
  const run = async () => {
    const now = Date.now()
    const gap =
      paginationPage && lastFetchSteamId === steamId ? PAGE_GAP_MS : MIN_GAP_MS
    const wait = lastFetchAt + gap - now
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastFetchAt = Date.now()
    lastFetchSteamId = steamId
  }
  const next = fetchChain.then(run, run)
  fetchChain = next.then(() => undefined, () => undefined)
  await next
}

function decodeBody(buffer: Buffer, encoding: string): string {
  const asText = buffer.toString("utf-8")
  if (asText.trim().startsWith("{")) return asText

  try {
    if (encoding.includes("gzip") || (buffer[0] === 0x1f && buffer[1] === 0x8b)) {
      return gunzipSync(buffer).toString("utf-8")
    }
    if (encoding.includes("deflate")) {
      return inflateSync(buffer).toString("utf-8")
    }
  } catch {
    /* fall through */
  }
  return asText
}

export interface SteamAssetProperty {
  propertyid: number
  int_value?: string
  float_value?: string
  string_value?: string
}

export interface SteamInventoryPageRaw {
  assets: unknown[]
  descriptions: unknown[]
  /**
   * Current Steam inventories put wear, pattern, and the item certificate
   * here, keyed by assetid, instead of on each asset.
   */
  asset_properties?: { assetid?: string; asset_properties?: SteamAssetProperty[] }[]
  total_inventory_count: number
  more?: number
  /** Current Steam community payload uses this instead of `more`. */
  more_items?: number | boolean
  last_assetid?: string
  success?: boolean | number
}

/** Copy the top-level property rows onto each asset. Assets that already have properties are left as Steam sent them. */
export function attachAssetProperties<T>(
  assets: T[],
  rows: SteamInventoryPageRaw["asset_properties"],
): T[] {
  if (!rows?.length) return assets
  const byId = new Map<string, SteamAssetProperty[]>()
  for (const row of rows) {
    if (!row?.assetid || !Array.isArray(row.asset_properties)) continue
    byId.set(String(row.assetid), row.asset_properties)
  }
  if (byId.size === 0) return assets
  return assets.map((asset) => {
    if (!asset || typeof asset !== "object") return asset
    const record = asset as { assetid?: string; asset_properties?: unknown }
    const extra = record.assetid != null ? byId.get(String(record.assetid)) : undefined
    if (!extra || (Array.isArray(record.asset_properties) && record.asset_properties.length > 0)) return asset
    return { ...record, asset_properties: extra } as T
  })
}

export function inventoryPageHasMore(data: {
  more?: number
  more_items?: number | boolean
}): boolean {
  return data.more === 1 || data.more_items === 1 || data.more_items === true
}

function parseInventoryJson(jsonStr: string): SteamInventoryPageRaw {
  if (!jsonStr || jsonStr.trim() === "null") throw new Error("steam_unavailable")
  let data: SteamInventoryPageRaw & { success?: boolean }
  try {
    data = JSON.parse(jsonStr) as SteamInventoryPageRaw & { success?: boolean }
  } catch {
    throw new Error("steam_unavailable")
  }
  if (!data || data.success === false) throw new Error("private")
  return data
}

async function curlInventoryOnce(url: string, steamId: string): Promise<SteamInventoryPageRaw> {
  const curlBin = process.env.CURL_PATH?.trim() || "/usr/bin/curl"
  const { stdout } = await execFileAsync(
    curlBin,
    [
      "-sS",
      "--compressed",
      "--connect-timeout",
      "5",
      "--max-time",
      CURL_MAX_TIME_SEC,
      "-w",
      "\n%{http_code}",
      "-H",
      `User-Agent: ${BROWSER_UA}`,
      "-H",
      "Accept: application/json, text/javascript, */*; q=0.01",
      "-H",
      "Accept-Language: en-US,en;q=0.9",
      "-H",
      `Referer: https://steamcommunity.com/profiles/${steamId}/inventory`,
      url,
    ],
    { maxBuffer: 32 * 1024 * 1024, timeout: CURL_KILL_MS },
  )
  const lines = stdout.trimEnd().split("\n")
  const statusLine = lines.pop() ?? ""
  const httpCode = Number.parseInt(statusLine, 10)
  const body = lines.join("\n")
  if (httpCode === 403 || httpCode === 401) throw new Error("private")
  if (httpCode === 429) throw new Error("steam_429")
  if (httpCode < 200 || httpCode >= 300) throw new Error(`steam_${httpCode}`)
  if (!body.trim() || body.trim() === "null") {
    throw new Error(httpCode === 200 ? "steam_429" : "steam_unavailable")
  }
  return parseInventoryJson(body)
}

function curlFailure(err: unknown): Error {
  const msg = err instanceof Error ? err.message : String(err)
  if (msg === "private" || msg.startsWith("steam_")) return err instanceof Error ? err : new Error(msg)
  const killed = typeof err === "object" && err !== null && "killed" in err && (err as { killed?: boolean }).killed
  if (killed || msg.includes("ETIMEDOUT") || msg.includes("SIGTERM") || msg.includes("timeout")) {
    return new Error("steam_unavailable")
  }
  return new Error("steam_unavailable")
}

/** VPS: Node fetch often gets 429 while system curl succeeds — same URL as manual SSH test. */
async function fetchInventoryJsonViaCurl(url: string, steamId: string): Promise<SteamInventoryPageRaw> {
  try {
    return await curlInventoryOnce(url, steamId)
  } catch (e: unknown) {
    throw curlFailure(e)
  }
}

async function fetchInventoryJsonViaWebApi(
  steamId: string,
  startAssetId?: string,
): Promise<SteamInventoryPageRaw | null> {
  const apiKey = process.env.STEAM_API_KEY?.trim()
  if (!apiKey) return null
  const params = new URLSearchParams({
    key: apiKey,
    steamid: steamId,
    appid: "730",
    contextid: "2",
    get_descriptions: "1",
    count: String(PAGE_SIZE),
    language: "english",
  })
  if (startAssetId) params.set("start_assetid", startAssetId)
  const res = await fetch(
    `https://api.steampowered.com/IEconService/GetInventoryItemsWithDescriptions/v1/?${params}`,
    { cache: "no-store", signal: AbortSignal.timeout(STEAM_FETCH_MS) },
  )
  if (res.status === 403 || res.status === 401) throw new Error("private")
  if (res.status === 429) throw new Error("steam_429")
  if (!res.ok) throw new Error(`steam_${res.status}`)
  const body = (await res.json()) as { response?: SteamInventoryPageRaw & { success?: boolean | number } }
  const data = body.response
  if (!data || data.success === false) throw new Error("private")
  if (!Array.isArray(data.assets) && !Array.isArray(data.descriptions)) {
    throw new Error("steam_unavailable")
  }
  return data
}

async function fetchInventoryJson(
  steamId: string,
  startAssetId?: string,
): Promise<SteamInventoryPageRaw> {
  const params = new URLSearchParams({ l: "english", count: String(PAGE_SIZE) })
  if (startAssetId) params.set("start_assetid", startAssetId)

  const url = `https://steamcommunity.com/inventory/${steamId}/730/2?${params}`

  await throttleSteamCommunity(steamId, Boolean(startAssetId))

  try {
    const fromApi = await fetchInventoryJsonViaWebApi(steamId, startAssetId)
    if (fromApi) return fromApi
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private") throw e
  }

  const headers = {
    "User-Agent": BROWSER_UA,
    Accept: "application/json, text/javascript, */*; q=0.01",
    "Accept-Language": "en-US,en;q=0.9",
    Referer: `https://steamcommunity.com/profiles/${steamId}/inventory`,
  }

  try {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(STEAM_FETCH_MS),
    })

    if (res.status === 403 || res.status === 401) throw new Error("private")
    if (res.status === 429 || res.status === 503) throw new Error(res.status === 429 ? "steam_429" : "steam_503")
    if (!res.ok) throw new Error(`steam_${res.status}`)

    const buffer = Buffer.from(await res.arrayBuffer())
    const encoding = res.headers.get("content-encoding") || ""
    const jsonStr = decodeBody(buffer, encoding)
    if (!jsonStr || jsonStr.trim() === "null") throw new Error("steam_429")
    return parseInventoryJson(jsonStr)
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private") throw e
    return fetchInventoryJsonViaCurl(url, steamId)
  }
}

export async function fetchSteamInventoryPage<TAsset, TDesc>(
  steamId: string,
  startAssetId?: string,
): Promise<{
  assets: TAsset[]
  descriptions: TDesc[]
  total: number
  more: boolean
  lastAssetId?: string
}> {
  const data = await fetchInventoryJson(steamId, startAssetId)
  return {
    assets: attachAssetProperties(data.assets || [], data.asset_properties) as TAsset[],
    descriptions: (data.descriptions || []) as TDesc[],
    total: data.total_inventory_count || 0,
    more: inventoryPageHasMore(data),
    lastAssetId: data.last_assetid,
  }
}