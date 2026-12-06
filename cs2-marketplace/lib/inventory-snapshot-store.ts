import { promises as fs } from "fs"
import path from "path"
import type { InventoryItem } from "@/lib/inventory-types"
import { isDbEnabled, query } from "@/lib/db"

const DATA_DIR = path.join(process.cwd(), "data")
const DATA_PATH = path.join(DATA_DIR, "inventory-snapshots.json")

export type InventorySnapshot = {
  items: InventoryItem[]
  total: number
  fetchedAt: number
}

type FileStore = { snapshots: Record<string, InventorySnapshot> }

async function readFileStore(): Promise<FileStore> {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf-8")
    const parsed = JSON.parse(raw) as FileStore
    return { snapshots: parsed.snapshots ?? {} }
  } catch {
    return { snapshots: {} }
  }
}

async function writeFileStore(store: FileStore): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(DATA_PATH, JSON.stringify(store, null, 2), "utf-8")
}

export async function getInventorySnapshot(steamId: string): Promise<InventorySnapshot | null> {
  if (isDbEnabled()) {
    const res = await query<{ items: InventoryItem[]; total: number; fetched_at: string }>(
      `SELECT items, total, fetched_at FROM inventory_snapshots WHERE steam_id = $1`,
      [steamId],
    )
    const row = res.rows[0]
    if (!row) return null
    return {
      items: row.items ?? [],
      total: Number(row.total) || 0,
      fetchedAt: Number(row.fetched_at) || 0,
    }
  }
  const store = await readFileStore()
  return store.snapshots[steamId] ?? null
}

export async function saveInventorySnapshot(steamId: string, snapshot: InventorySnapshot): Promise<void> {
  if (isDbEnabled()) {
    await query(
      `INSERT INTO inventory_snapshots (steam_id, items, total, fetched_at)
       VALUES ($1, $2::jsonb, $3, $4)
       ON CONFLICT (steam_id) DO UPDATE SET
         items = EXCLUDED.items,
         total = EXCLUDED.total,
         fetched_at = EXCLUDED.fetched_at`,
      [steamId, JSON.stringify(snapshot.items), snapshot.total, snapshot.fetchedAt],
    )
    return
  }
  const store = await readFileStore()
  store.snapshots[steamId] = snapshot
  await writeFileStore(store)
}