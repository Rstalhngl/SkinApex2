/** Same Steam redirect the header login button uses. */
export function startSteamLogin() {
  const params = new URLSearchParams(window.location.search)
  const token = params.get("_ingress_token")
  const origin = encodeURIComponent(window.location.origin)
  const url = `/api/auth/steam?origin=${origin}` + (token ? `&_ingress_token=${encodeURIComponent(token)}` : "")
  window.location.href = url
}
