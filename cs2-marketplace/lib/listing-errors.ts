export function steamLimitMinutes(retryAfterSeconds: number | undefined): number {
  const seconds = retryAfterSeconds != null && retryAfterSeconds > 0 ? retryAfterSeconds : 60
  return Math.max(1, Math.ceil(seconds / 60))
}

/**
 * Price field for the listing dialog. `null` means keep the price the seller
 * already typed. A new item seeds the reference price. Closing clears it.
 */
export function nextListingPriceDraft(
  openAssetId: string | null,
  previousAssetId: string | null,
  refPrice: number | null,
): { assetId: string | null; price: string | null } {
  if (!openAssetId) return { assetId: null, price: "" }
  if (previousAssetId === openAssetId) return { assetId: openAssetId, price: null }
  return { assetId: openAssetId, price: refPrice != null ? String(refPrice) : "" }
}

export function listingErrorMessage(
  error: string | undefined,
  t: (key: string, vars?: Record<string, string | number>) => string,
  details?: { retryAfterSeconds?: number },
): { title: string; description?: string } {
  switch (error) {
    case "unauthorized":
      return { title: t("listings.errorUnauthorized") }
    case "inventory_private":
      return { title: t("listings.errorPrivate") }
    case "asset_not_owned":
      return { title: t("listings.errorNotOwned") }
    case "already_listed":
      return { title: t("listings.errorAlreadyListed") }
    case "steam_rate_limited":
      return { title: t("listings.errorSteamLimited", { minutes: steamLimitMinutes(details?.retryAfterSeconds) }) }
    case "steam_unavailable":
      return { title: t("listings.errorSteam") }
    case "invalid_request":
      return { title: t("listings.errorInvalid") }
    case "profile_incomplete":
      return { title: t("profile.completeDesc") }
    case "item_not_deposited":
      return { title: t("listings.errorNotDeposited") }
    default:
      return { title: t("listings.errorGeneric") }
  }
}
