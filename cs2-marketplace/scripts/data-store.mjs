import { readFile, writeFile, mkdir } from "fs/promises"
import path from "path"
import { fileURLToPath } from "url"

const rootDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")
export const dataDir = path.join(rootDir, "data")
export const listingsPath = path.join(dataDir, "listings.json")
export const snapshotsPath = path.join(dataDir, "inventory-snapshots.json")

export async function loadEnvFiles() {
  for (const name of [".env.local", ".env"]) {
    try {
      const raw = await readFile(path.join(rootDir, name), "utf8")
      for (const line of raw.split("\n")) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith("#")) continue
        const eq = trimmed.indexOf("=")
        if (eq <= 0) continue
        const key = trimmed.slice(0, eq).trim()
        let value = trimmed.slice(eq + 1).trim()
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1)
        }
        if (!process.env[key]) process.env[key] = value
      }
    } catch {
      /* missing file */
    }
  }
}

async function pgClient() {
  const url = process.env.DATABASE_URL?.trim()
  if (!url) return null
  const pg = await import("pg")
  const Pool = pg.default?.Pool ?? pg.Pool
  return new Pool({ connectionString: url })
}

function publicDbError(error) {
  const message = error instanceof Error ? error.message : String(error)
  if (/postgres:\/\/|password|DATABASE_URL|@/i.test(message)) return new Error("database connection failed")
  return error
}

export async function readStoredListings() {
  const pool = await pgClient()
  if (pool) {
    try {
      const res = await pool.query("SELECT id, payload FROM listings")
      return { source: "postgres:listings", listings: res.rows.map((row) => row.payload) }
    } catch (error) {
      throw publicDbError(error)
    } finally {
      await pool.end()
    }
  }
  try {
    const parsed = JSON.parse(await readFile(listingsPath, "utf8"))
    return { source: listingsPath, listings: Array.isArray(parsed.listings) ? parsed.listings : [], nextId: parsed.nextId ?? 1 }
  } catch {
    return { source: listingsPath, listings: [], nextId: 1 }
  }
}

export async function patchListingInspectFields(patches) {
  const pool = await pgClient()
  if (pool) {
    try {
      for (const patch of patches) {
        const extra = {}
        if (patch.inspectLink) extra.inspectLink = patch.inspectLink
        if (patch.float != null) extra.float = patch.float
        if (patch.patternSeed != null) extra.patternSeed = patch.patternSeed
        if (Object.keys(extra).length === 0) continue
        await pool.query(
          `UPDATE listings SET payload = payload || $2::jsonb WHERE id = $1`,
          [patch.listingId, JSON.stringify(extra)],
        )
      }
      return "postgres:listings"
    } catch (error) {
      throw publicDbError(error)
    } finally {
      await pool.end()
    }
  }
  const current = await readStoredListings()
  const byId = new Map(patches.map((patch) => [patch.listingId, patch]))
  const listings = current.listings.map((listing) => {
    const patch = byId.get(listing.id)
    if (!patch) return listing
    return {
      ...listing,
      ...(patch.inspectLink ? { inspectLink: patch.inspectLink } : {}),
      ...(patch.float != null ? { float: patch.float } : {}),
      ...(patch.patternSeed != null ? { patternSeed: patch.patternSeed } : {}),
    }
  })
  await mkdir(dataDir, { recursive: true })
  await writeFile(listingsPath, JSON.stringify({ listings, nextId: current.nextId ?? 1 }, null, 2))
  return listingsPath
}

export async function readStoredSnapshots() {
  const pool = await pgClient()
  if (pool) {
    try {
      const res = await pool.query("SELECT steam_id, items, total, fetched_at FROM inventory_snapshots")
      const snapshots = {}
      for (const row of res.rows) {
        snapshots[row.steam_id] = {
          items: row.items ?? [],
          total: Number(row.total) || 0,
          fetchedAt: Number(row.fetched_at) || 0,
        }
      }
      return { source: "postgres:inventory_snapshots", snapshots }
    } catch (error) {
      throw publicDbError(error)
    } finally {
      await pool.end()
    }
  }
  try {
    const parsed = JSON.parse(await readFile(snapshotsPath, "utf8"))
    return { source: snapshotsPath, snapshots: parsed.snapshots ?? {} }
  } catch {
    return { source: snapshotsPath, snapshots: {} }
  }
}

export async function writeStoredSnapshot(steamId, snapshot) {
  const pool = await pgClient()
  if (pool) {
    try {
      await pool.query(
        `INSERT INTO inventory_snapshots (steam_id, items, total, fetched_at)
         VALUES ($1, $2::jsonb, $3, $4)
         ON CONFLICT (steam_id) DO UPDATE SET
           items = EXCLUDED.items,
           total = EXCLUDED.total,
           fetched_at = EXCLUDED.fetched_at`,
        [steamId, JSON.stringify(snapshot.items), snapshot.total, snapshot.fetchedAt],
      )
      return "postgres:inventory_snapshots"
    } catch (error) {
      throw publicDbError(error)
    } finally {
      await pool.end()
    }
  }
  const current = await readStoredSnapshots()
  current.snapshots[steamId] = snapshot
  await mkdir(dataDir, { recursive: true })
  await writeFile(snapshotsPath, JSON.stringify({ snapshots: current.snapshots }, null, 2))
  return snapshotsPath
}
