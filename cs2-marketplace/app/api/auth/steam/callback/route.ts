import { NextRequest, NextResponse } from "next/server"
import { isAllowedAuthOrigin } from "@/lib/app-config"
import { sessionCookieOptions, signSession, SESSION_COOKIE } from "@/lib/session"
import { fetchSteamProfile } from "@/lib/steam-profile"

const STEAM_OPENID = "https://steamcommunity.com/openid/login"
const STEAM_ID_REGEX = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d+)$/

function getBaseUrl(request: NextRequest): string | null {
  const clientOrigin = request.nextUrl.searchParams.get("origin")
  if (clientOrigin) {
    const normalized = clientOrigin.replace(/\/$/, "")
    return isAllowedAuthOrigin(normalized) ? normalized : null
  }
  const envBase = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "")
  if (envBase && isAllowedAuthOrigin(envBase)) return envBase
  if (process.env.NODE_ENV !== "production") {
    const fwdHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim()
    const fwdProto = request.headers.get("x-forwarded-proto") ?? "https"
    if (fwdHost && !fwdHost.startsWith("localhost"))
      return `${fwdProto}://${fwdHost}`
    return new URL(request.url).origin
  }
  return null
}

export async function GET(request: NextRequest) {
  const baseUrl = getBaseUrl(request)
  if (!baseUrl) {
    return NextResponse.redirect(new URL("/", request.url))
  }
  const searchParams = request.nextUrl.searchParams
  const ingressToken = searchParams.get("_ingress_token")
  const params = Object.fromEntries(searchParams.entries())

  const verifyParams = new URLSearchParams({ ...params, "openid.mode": "check_authentication" })
  let isValid = false
  try {
    const res = await fetch(STEAM_OPENID, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: verifyParams.toString(),
    })
    isValid = (await res.text()).includes("is_valid:true")
  } catch {}

  const buildHomeUrl = (extra?: Record<string, string>) => {
    const u = new URL(baseUrl)
    if (ingressToken) u.searchParams.set("_ingress_token", ingressToken)
    if (extra) Object.entries(extra).forEach(([k, v]) => u.searchParams.set(k, v))
    return u.toString()
  }

  if (!isValid) return NextResponse.redirect(buildHomeUrl({ authError: "1" }))

  const claimedId = params["openid.claimed_id"] ?? ""
  const match = claimedId.match(STEAM_ID_REGEX)
  if (!match) return NextResponse.redirect(buildHomeUrl({ authError: "1" }))

  const steamId = match[1]
  const { name: steamName, avatar: steamAvatar } = await fetchSteamProfile(steamId)

  const token = signSession({ steamId, steamName, steamAvatar })
  const response = NextResponse.redirect(buildHomeUrl({ authSuccess: "1" }))
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions())
  return response
}
