import { execFile } from "child_process"
import { promisify } from "util"
import { gunzipSync, inflateSync } from "zlib"

const execFileAsync = promisify(execFile)

const PAGE_SIZE = 2000
const STEAM_FETCH_MS = 25_000
const MIN_GAP_MS = Number(process.env.STEAM_INVENTORY_GAP_MS) || 3_000
const PAGE_GAP_MS = Number(process.env.STEAM_INVENTORY_PAGE_GAP_MS) || 600
const MAX_ATTEMPTS = 1

let lastFetchAt = 0
let lastFetchSteamId: string | null = null
let fetchChain: Promise<void> = Promise.resolve()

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

export interface SteamInventoryPageRaw {
  assets: unknown[]
  descriptions: unknown[]
  total_inventory_count: number
  more: number
  last_assetid?: string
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

/** VPS: Node fetch often gets 429 while system curl succeeds — same URL as manual SSH test. */
async function fetchInventoryJsonViaCurl(url: string, steamId: string): Promise<SteamInventoryPageRaw> {
  const curlBin = process.env.CURL_PATH?.trim() || "/usr/bin/curl"
  const { stdout } = await execFileAsync(
    curlBin,
    [
      "-sS",
      "--compressed",
      "--connect-timeout",
      "12",
      "--max-time",
      "22",
      "-w",
      "\n%{http_code}",
      "-H",
      "User-Agent: Valve/Steam HTTP Client 1.0",
      "-H",
      "Accept: application/json",
      "-H",
      `Referer: https://steamcommunity.com/profiles/${steamId}/inventory/`,
      url,
    ],
    { maxBuffer: 32 * 1024 * 1024 },
  )
  const lines = stdout.trimEnd().split("\n")
  const statusLine = lines.pop() ?? ""
  const httpCode = Number.parseInt(statusLine, 10)
  const body = lines.join("\n")
  if (httpCode === 403 || httpCode === 401) throw new Error("private")
  if (httpCode === 429) throw new Error("steam_429")
  if (httpCode < 200 || httpCode >= 300) throw new Error(`steam_${httpCode}`)
  return parseInventoryJson(body)
}

async function fetchInventoryJson(
  steamId: string,
  startAssetId?: string,
): Promise<SteamInventoryPageRaw> {
  const params = new URLSearchParams({ l: "english", count: String(PAGE_SIZE) })
  if (startAssetId) params.set("start_assetid", startAssetId)

  const url = `https://steamcommunity.com/inventory/${steamId}/730/2?${params}`

  await throttleSteamCommunity(steamId, Boolean(startAssetId))

  // On VPS, Node fetch often gets steam_429 while /usr/bin/curl returns 200 (same as manual SSH test).
  const useCurlFirst =
    process.env.STEAM_INVENTORY_CURL !== "false" &&
    (process.env.NODE_ENV === "production" || process.env.STEAM_INVENTORY_CURL === "true")

  if (useCurlFirst) {
    try {
      return await fetchInventoryJsonViaCurl(url, steamId)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      if (msg === "private" || (msg.startsWith("steam_") && msg !== "steam_unavailable")) throw e
    }
  }

  const headers = {
    "User-Agent": "Valve/Steam HTTP Client 1.0",
    Accept: "application/json, text/plain, */*",
    Referer: `https://steamcommunity.com/profiles/${steamId}/inventory/`,
  }

  let lastStatus = 0
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(STEAM_FETCH_MS),
    })
    lastStatus = res.status

    if (res.status === 429 || res.status === 503) continue

    if (res.status === 403 || res.status === 401) throw new Error("private")
    if (!res.ok) throw new Error(`steam_${res.status}`)

    const buffer = Buffer.from(await res.arrayBuffer())
    const encoding = res.headers.get("content-encoding") || ""
    const jsonStr = decodeBody(buffer, encoding)

    if (!jsonStr || jsonStr.trim() === "null") {
      throw new Error(lastStatus === 429 ? "steam_429" : "steam_unavailable")
    }

    return parseInventoryJson(jsonStr)
  }

  try {
    return await fetchInventoryJsonViaCurl(url, steamId)
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === "private" || msg.startsWith("steam_")) throw e
    throw new Error(lastStatus === 429 ? "steam_429" : "steam_503")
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
    assets: (data.assets || []) as TAsset[],
    descriptions: (data.descriptions || []) as TDesc[],
    total: data.total_inventory_count || 0,
    more: data.more === 1,
    lastAssetId: data.last_assetid,
  }
}