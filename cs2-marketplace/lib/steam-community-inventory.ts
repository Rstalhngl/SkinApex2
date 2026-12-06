import { gunzipSync, inflateSync } from "zlib"

const PAGE_SIZE = 2000
const STEAM_FETCH_MS = 25_000
const MIN_GAP_MS = 4_000
const MAX_ATTEMPTS = 6

let lastFetchAt = 0
let fetchChain: Promise<void> = Promise.resolve()

/** Serialize Steam Community inventory calls — one IP, strict rate limits. */
async function throttleSteamCommunity(): Promise<void> {
  const run = async () => {
    const now = Date.now()
    const wait = lastFetchAt + MIN_GAP_MS - now
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    lastFetchAt = Date.now()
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

async function fetchInventoryJson(
  steamId: string,
  startAssetId?: string,
): Promise<SteamInventoryPageRaw> {
  const params = new URLSearchParams({ l: "english", count: String(PAGE_SIZE) })
  if (startAssetId) params.set("start_assetid", startAssetId)

  const url = `https://steamcommunity.com/inventory/${steamId}/730/2?${params}`
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "application/json, text/plain, */*",
    Referer: `https://steamcommunity.com/profiles/${steamId}/inventory/`,
  }

  await throttleSteamCommunity()

  let lastStatus = 0
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const res = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(STEAM_FETCH_MS),
    })
    lastStatus = res.status

    if (res.status === 429 || res.status === 503) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)))
      continue
    }

    if (res.status === 403 || res.status === 401) throw new Error("private")
    if (!res.ok) throw new Error(`steam_${res.status}`)

    const buffer = Buffer.from(await res.arrayBuffer())
    const encoding = res.headers.get("content-encoding") || ""
    const jsonStr = decodeBody(buffer, encoding)

    if (!jsonStr || jsonStr.trim() === "null") {
      throw new Error(lastStatus === 429 ? "steam_429" : "steam_unavailable")
    }

    let data: SteamInventoryPageRaw & { success?: boolean }
    try {
      data = JSON.parse(jsonStr) as SteamInventoryPageRaw & { success?: boolean }
    } catch {
      throw new Error("steam_unavailable")
    }

    if (!data || data.success === false) throw new Error("private")

    return data
  }

  throw new Error(lastStatus === 429 ? "steam_429" : "steam_503")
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