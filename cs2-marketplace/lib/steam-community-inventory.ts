import { execFile } from "child_process"
import { randomBytes } from "crypto"
import { promises as fs } from "fs"
import { tmpdir } from "os"
import path from "path"
import { promisify } from "util"
import { gunzipSync, inflateSync } from "zlib"
import {
  parseRetryAfterMs,
  steamInventoryLimiter,
  SteamRetryableError,
} from "./steam-inventory-gate"

const execFileAsync = promisify(execFile)

const PAGE_SIZE = 2000
const STEAM_FETCH_MS = 8_000
const CURL_MAX_TIME_SEC = "8"
const CURL_KILL_MS = 10_000

/**
 * Node's fetch is rejected with HTTP 429 and body `null` (no Retry-After) when
 * the User-Agent is a browser string or Accept-Language is `en-US,en;q=0.9`.
 * The same URL with User-Agent `curl/8.5.0` and Accept-Language `*` returns 200.
 * A plain curl with no extra headers does too. No cookie is required.
 */
export const STEAM_COMMUNITY_USER_AGENT = "curl/8.5.0"

export function steamCommunityRequestHeaders(steamId: string): Record<string, string> {
  return {
    "User-Agent": STEAM_COMMUNITY_USER_AGENT,
    Accept: "application/json, text/javascript, */*; q=0.01",
    "Accept-Language": "*",
    Referer: `https://steamcommunity.com/profiles/${steamId}/inventory`,
  }
}

/** Remaining global Steam cooldown. This value lives in this process only. */
export function getSteamInventoryRateLimitRemainingMs(): number {
  return steamInventoryLimiter.remainingMs()
}

/** Clears the in-memory cooldown, success cache, and per-seller timer. */
export function resetSteamInventoryGate(): void {
  steamInventoryLimiter.reset()
}

function maskSteamId(value: string): string {
  return value.replace(/\b7656\d{10,}\b/g, (id) => `${id.slice(0, 4)}…${id.slice(-4)}`)
}

function rateLimitHeaderLines(lines: readonly string[]): string[] {
  return lines.filter((line) => /^(retry-after|x-rate|ratelimit|x-ratelimit|rate-limit)/i.test(line.trim()))
}

function traceSteamExchange(details: {
  url: string
  userAgent: string
  acceptLanguage: string
  status: number | string
  retryAfter: string | null | undefined
  headerLines: readonly string[]
  body: string
}): void {
  if (process.env.STEAM_INVENTORY_TRACE !== "1") return
  const url = new URL(details.url)
  url.searchParams.delete("key")
  const query = [...url.searchParams.entries()].map(([key, value]) => `${key}=${value}`).join("&")
  const rateLines = rateLimitHeaderLines(details.headerLines.map((line) => maskSteamId(line)))
  console.log(`steam request ${maskSteamId(`${url.origin}${url.pathname}`)}?${maskSteamId(query)}`)
  console.log(`request user-agent=${details.userAgent} accept-language=${details.acceptLanguage} cookie=(none sent)`)
  console.log(`status ${details.status} retry-after ${details.retryAfter?.trim() || "(none)"}`)
  console.log(`rate-limit headers ${rateLines.length ? rateLines.join(" | ") : "(none)"}`)
  console.log(`body ${JSON.stringify(maskSteamId(details.body.slice(0, 200)))}`)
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

function throwForStatus(status: number, retryAfterMs?: number, emptyBody = false): never {
  if (status === 403 || status === 401) throw new Error("private")
  if (status === 429 || emptyBody) throw new SteamRetryableError(429, retryAfterMs)
  if (status >= 500) throw new SteamRetryableError(status, retryAfterMs)
  throw new Error(`steam_${status}`)
}

async function curlInventoryOnce(url: string, steamId: string): Promise<SteamInventoryPageRaw> {
  const curlBin = process.env.CURL_PATH?.trim() || "/usr/bin/curl"
  const headerPath = path.join(tmpdir(), `steam-inv-${process.pid}-${randomBytes(4).toString("hex")}.hdr`)
  try {
    const { stdout } = await execFileAsync(
      curlBin,
      [
        "-sS",
        "--compressed",
        "--connect-timeout",
        "5",
        "--max-time",
        CURL_MAX_TIME_SEC,
        "-D",
        headerPath,
        "-w",
        "\n%{http_code}",
        "-H",
        `User-Agent: ${STEAM_COMMUNITY_USER_AGENT}`,
        "-H",
        "Accept: application/json, text/javascript, */*; q=0.01",
        "-H",
        "Accept-Language: *",
        "-H",
        `Referer: https://steamcommunity.com/profiles/${steamId}/inventory`,
        url,
      ],
      { maxBuffer: 32 * 1024 * 1024, timeout: CURL_KILL_MS },
    )
    const headerText = await fs.readFile(headerPath, "utf8").catch(() => "")
    const retryAfterHeader = headerText.match(/^retry-after:\s*(.+)$/im)?.[1]
    const retryAfter = parseRetryAfterMs(retryAfterHeader)
    const lines = stdout.trimEnd().split("\n")
    const statusLine = lines.pop() ?? ""
    const httpCode = Number.parseInt(statusLine, 10)
    const body = lines.join("\n")
    traceSteamExchange({
      url,
      userAgent: STEAM_COMMUNITY_USER_AGENT,
      acceptLanguage: "*",
      status: Number.isFinite(httpCode) ? httpCode : statusLine,
      retryAfter: retryAfterHeader,
      headerLines: headerText.split(/\r?\n/),
      body,
    })
    if (httpCode === 403 || httpCode === 401) throw new Error("private")
    if (httpCode === 429 || httpCode >= 500) throw new SteamRetryableError(httpCode, retryAfter)
    if (httpCode < 200 || httpCode >= 300) throw new Error(`steam_${httpCode}`)
    if (!body.trim() || body.trim() === "null") throwForStatus(httpCode === 200 ? 429 : httpCode, retryAfter, true)
    return parseInventoryJson(body)
  } finally {
    await fs.unlink(headerPath).catch(() => undefined)
  }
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
  const webUrl = `https://api.steampowered.com/IEconService/GetInventoryItemsWithDescriptions/v1/?${params}`
  const res = await fetch(webUrl, {
    headers: { "User-Agent": STEAM_COMMUNITY_USER_AGENT, Accept: "application/json", "Accept-Language": "*" },
    cache: "no-store",
    signal: AbortSignal.timeout(STEAM_FETCH_MS),
  })
  const webBody = await res.text()
  traceSteamExchange({
    url: webUrl,
    userAgent: STEAM_COMMUNITY_USER_AGENT,
    acceptLanguage: "*",
    status: res.status,
    retryAfter: res.headers.get("retry-after"),
    headerLines: [...res.headers.entries()].map(([key, value]) => `${key}: ${value}`),
    body: webBody,
  })
  if (res.status === 403 || res.status === 401) throw new Error("private")
  if (res.status === 429 || res.status >= 500) {
    throw new SteamRetryableError(res.status, parseRetryAfterMs(res.headers.get("retry-after")))
  }
  if (!res.ok) throw new Error(`steam_${res.status}`)
  const body = JSON.parse(webBody) as { response?: SteamInventoryPageRaw & { success?: boolean | number } }
  const data = body.response
  if (!data || data.success === false) throw new Error("private")
  if (!Array.isArray(data.assets) && !Array.isArray(data.descriptions)) {
    throw new Error("steam_unavailable")
  }
  return data
}

async function loadInventoryOnce(
  steamId: string,
  startAssetId?: string,
): Promise<SteamInventoryPageRaw> {
  const params = new URLSearchParams({ l: "english", count: String(PAGE_SIZE) })
  if (startAssetId) params.set("start_assetid", startAssetId)
  const url = `https://steamcommunity.com/inventory/${steamId}/730/2?${params}`

  try {
    const fromApi = await fetchInventoryJsonViaWebApi(steamId, startAssetId)
    if (fromApi) return fromApi
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private") throw e
  }

  const headers = steamCommunityRequestHeaders(steamId)

  try {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(STEAM_FETCH_MS),
    })

    const retryAfterHeader = res.headers.get("retry-after")
    const retryAfter = parseRetryAfterMs(retryAfterHeader)
    const buffer = Buffer.from(await res.arrayBuffer())
    const encoding = res.headers.get("content-encoding") || ""
    const jsonStr = decodeBody(buffer, encoding)
    traceSteamExchange({
      url,
      userAgent: headers["User-Agent"],
      acceptLanguage: headers["Accept-Language"],
      status: res.status,
      retryAfter: retryAfterHeader,
      headerLines: [...res.headers.entries()].map(([key, value]) => `${key}: ${value}`),
      body: jsonStr,
    })
    if (res.status === 403 || res.status === 401) throw new Error("private")
    if (res.status === 429 || res.status >= 500) throw new SteamRetryableError(res.status, retryAfter)
    if (!res.ok) throw new Error(`steam_${res.status}`)
    if (!jsonStr || jsonStr.trim() === "null") throw new SteamRetryableError(429, retryAfter)
    return parseInventoryJson(jsonStr)
  } catch (e: unknown) {
    if (e instanceof SteamRetryableError) throw e
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private") throw e
    return fetchInventoryJsonViaCurl(url, steamId)
  }
}

async function fetchInventoryJson(
  steamId: string,
  startAssetId: string | undefined,
  bypassCache: boolean,
): Promise<SteamInventoryPageRaw> {
  return steamInventoryLimiter.run({
    steamId,
    cacheKey: `${steamId}:${startAssetId ?? ""}`,
    bypassCache,
    continuation: Boolean(startAssetId),
    perform: () => loadInventoryOnce(steamId, startAssetId),
  })
}

export async function fetchSteamInventoryPage<TAsset, TDesc>(
  steamId: string,
  startAssetId?: string,
  opts?: { bypassCache?: boolean },
): Promise<{
  assets: TAsset[]
  descriptions: TDesc[]
  total: number
  more: boolean
  lastAssetId?: string
}> {
  const data = await fetchInventoryJson(steamId, startAssetId, Boolean(opts?.bypassCache))
  return {
    assets: attachAssetProperties(data.assets || [], data.asset_properties) as TAsset[],
    descriptions: (data.descriptions || []) as TDesc[],
    total: data.total_inventory_count || 0,
    more: inventoryPageHasMore(data),
    lastAssetId: data.last_assetid,
  }
}