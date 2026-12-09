import { NextResponse } from "next/server"
import { getSession } from "@/lib/api-auth"
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session"
import { fetchSteamProfile, usableSteamName } from "@/lib/steam-profile"

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ loggedIn: false })
  }

  let steamName = usableSteamName(session.steamName, session.steamId)
  let steamAvatar = session.steamAvatar

  if (!steamName || !steamAvatar) {
    const fresh = await fetchSteamProfile(session.steamId)
    if (!steamName && fresh.name) steamName = fresh.name
    if (!steamAvatar && fresh.avatar) steamAvatar = fresh.avatar
  }

  const body = {
    loggedIn: true,
    steamId: session.steamId,
    steamName,
    steamAvatar,
  }

  const changed = steamName !== session.steamName || steamAvatar !== session.steamAvatar
  const res = NextResponse.json(body)
  if (changed && (steamName || steamAvatar)) {
    res.cookies.set(
      SESSION_COOKIE,
      signSession({
        steamId: session.steamId,
        steamName,
        steamAvatar,
      }),
      sessionCookieOptions(),
    )
  }
  return res
}