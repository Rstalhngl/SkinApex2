import { usableSteamName } from "@/lib/steam-name"

export { usableSteamName } from "@/lib/steam-name"

type SteamIdentity = { name: string | null; avatar: string | null }

const cache = new Map<string, { at: number; identity: SteamIdentity }>()
const OK_MS = 10 * 60_000
const MISS_MS = 30_000

function readXml(xml: string, tag: string): string | null {
  return xml.match(new RegExp(`<${tag}><!\\[CDATA\\[([^\\]]+)\\]\\]><\\/${tag}>`))?.[1]
    ?? xml.match(new RegExp(`<${tag}>([^<]+)<\\/${tag}>`))?.[1]
    ?? null
}

async function fetchSteamProfileUncached(steamId: string): Promise<SteamIdentity> {
  const apiKey = process.env.STEAM_API_KEY?.trim()
  if (apiKey) {
    try {
      const res = await fetch(
        `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${apiKey}&steamids=${steamId}`,
        { signal: AbortSignal.timeout(8000) },
      )
      const data = await res.json()
      const player = data?.response?.players?.[0]
      if (player) {
        return {
          name: usableSteamName(player.personaname, steamId),
          avatar: player.avatarmedium ?? player.avatar ?? null,
        }
      }
    } catch {
      // fall through to the public profile page
    }
  }

  try {
    const res = await fetch(`https://steamcommunity.com/profiles/${steamId}/?xml=1`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SkinApex/1.0)" },
      signal: AbortSignal.timeout(8000),
    })
    const xml = await res.text()
    const name = usableSteamName(readXml(xml, "steamID"), steamId)
    const avatar = readXml(xml, "avatarMedium")
    if (name || avatar) return { name, avatar }
  } catch {
    // fall through
  }

  try {
    const res = await fetch(`https://steamcommunity.com/profiles/${steamId}`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SkinApex/1.0)" },
      signal: AbortSignal.timeout(8000),
    })
    const html = await res.text()
    const fromPersona = html.match(/"personaname":"((?:\\.|[^"\\])*)"/)?.[1]
    const fromTag = html.match(/class="actual_persona_name">([^<]+)</)?.[1]
    const fromTitle = html.match(/<title>Steam Community :: ([^<]+)<\/title>/)?.[1]
    const name = usableSteamName(fromPersona ?? fromTag ?? fromTitle, steamId)
    const avatar = html.match(/https:\/\/avatars\.[^"']+_medium\.jpg/)?.[0] ?? null
    return { name, avatar }
  } catch {
    return { name: null, avatar: null }
  }
}

export async function fetchSteamProfile(steamId: string): Promise<SteamIdentity> {
  const hit = cache.get(steamId)
  const maxAge = hit?.identity.name ? OK_MS : MISS_MS
  if (hit && Date.now() - hit.at < maxAge) return hit.identity

  const identity = await fetchSteamProfileUncached(steamId)
  cache.set(steamId, { at: Date.now(), identity })
  return identity
}