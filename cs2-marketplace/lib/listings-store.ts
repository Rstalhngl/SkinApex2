import { promises as fs } from "fs"
import path from "path"
import type { Listing, ListingsStore } from "@/lib/listing-types"
import { withStoreLock } from "@/lib/data-lock"
import { getCounter, isDbEnabled, query, setCounter } from "@/lib/db"

const DATA_DIR = path.join(process.cwd(), "data")
const DATA_PATH = path.join(DATA_DIR, "listings.json")

const EMPTY: ListingsStore = { listings: [], nextId: 1 }

async function readListingsStoreJson(): Promise<ListingsStore> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf-8")
    const parsed = JSON.parse(raw) as ListingsStore
    if (!Array.isArray(parsed.listings)) return { ...EMPTY }
    return {
      listings: parsed.listings,
      nextId: typeof parsed.nextId === "number" ? parsed.nextId : 1,
    }
  } catch {
    return { ...EMPTY }
  }
}

async function readListingsStorePg(): Promise<ListingsStore> {
  const [rows, nextId] = await Promise.all([
    query<{ payload: Listing }>("SELECT payload FROM listings"),
    getCounter("listing_id"),
  ])
  return {
    listings: rows.rows.map((r) => r.payload),
    nextId,
  }
}

async function writeListingsStoreJson(store: ListingsStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(DATA_PATH, JSON.stringify(store, null, 2), "utf-8")
}

async function writeListingsStorePg(store: ListingsStore): Promise<void> {
  await setCounter("listing_id", store.nextId)
  for (const listing of store.listings) {
    await query(
      `INSERT INTO listings (id, payload) VALUES ($1, $2::jsonb)
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
      [listing.id, JSON.stringify(listing)],
    )
  }
}

export async function readListingsStore(): Promise<ListingsStore> {
  if (isDbEnabled()) return readListingsStorePg()
  return withStoreLock("listings", readListingsStoreJson)
}

export async function writeListingsStore(store: ListingsStore): Promise<void> {
  if (isDbEnabled()) return writeListingsStorePg(store)
  return withStoreLock("listings", async () => writeListingsStoreJson(store))
}

/** Copy inspect links from an inventory fetch onto that seller's listings that lack one. */
export async function backfillListingInspectLinks(
  sellerId: string,
  links: ReadonlyMap<string, string>,
): Promise<number> {
  if (!sellerId || links.size === 0) return 0
  const apply = (store: ListingsStore) => {
    const changed: Listing[] = []
    const listings = store.listings.map((listing) => {
      if (listing.sellerId !== sellerId || listing.inspectLink) return listing
      const link = links.get(listing.assetId)
      if (!link) return listing
      const next = { ...listing, inspectLink: link }
      changed.push(next)
      return next
    })
    return { listings, changed }
  }

  if (isDbEnabled()) {
    const store = await readListingsStorePg()
    const { changed } = apply(store)
    for (const listing of changed) {
      await query(
        `UPDATE listings SET payload = $2::jsonb WHERE id = $1`,
        [listing.id, JSON.stringify(listing)],
      )
    }
    return changed.length
  }

  return withStoreLock("listings", async () => {
    const store = await readListingsStoreJson()
    const { listings, changed } = apply(store)
    if (changed.length === 0) return 0
    await writeListingsStoreJson({ ...store, listings })
    return changed.length
  })
}

export async function appendListingToStore(listing: Listing, nextId: number): Promise<void> {
  if (isDbEnabled()) {
    await setCounter("listing_id", nextId)
    await query(
      `INSERT INTO listings (id, payload) VALUES ($1, $2::jsonb)
       ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
      [listing.id, JSON.stringify(listing)],
    )
    return
  }
  return withStoreLock("listings", async () => {
    const store = await readListingsStoreJson()
    store.listings = [listing, ...store.listings.filter((l) => l.id !== listing.id)]
    store.nextId = nextId
    await writeListingsStoreJson(store)
  })
}

export async function getActiveListingsFromStore(): Promise<Listing[]> {
  if (isDbEnabled()) {
    const res = await query<{ payload: Listing }>(
      `SELECT payload FROM listings WHERE payload->>'status' = 'active'
       ORDER BY (payload->>'listedAt')::bigint DESC`,
    )
    return res.rows.map((r) => r.payload)
  }
  const store = await readListingsStore()
  return store.listings.filter((l) => l.status === "active")
}

/** Cancel all active listings when seller inventory becomes private. */
export async function cancelActiveListingsForSeller(sellerId: string): Promise<number> {
  const store = await readListingsStore()
  let count = 0
  store.listings = store.listings.map((listing) => {
    if (listing.sellerId === sellerId && listing.status === "active") {
      count++
      return { ...listing, status: "cancelled" }
    }
    return listing
  })
  if (count > 0) await writeListingsStore(store)
  return count
}
