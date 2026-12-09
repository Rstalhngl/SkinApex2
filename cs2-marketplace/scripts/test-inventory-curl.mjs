#!/usr/bin/env node
/** Run on server: node scripts/test-inventory-curl.mjs 76561198421835914 */
import { execFile } from "child_process"
import { promisify } from "util"

const execFileAsync = promisify(execFile)
const steamId = process.argv[2]?.trim()
if (!steamId) {
  console.error("Usage: node scripts/test-inventory-curl.mjs <steamId64>")
  process.exit(1)
}

const url = `https://steamcommunity.com/inventory/${steamId}/730/2?l=english&count=3`
const { stdout } = await execFileAsync("/usr/bin/curl", [
  "-sS",
  "--compressed",
  "--max-time",
  "25",
  "-w",
  "\n%{http_code}",
  "-H",
  "User-Agent: Valve/Steam HTTP Client 1.0",
  "-H",
  "Accept: application/json",
  "-H",
  `Referer: https://steamcommunity.com/profiles/${steamId}/inventory/`,
  url,
])
const lines = stdout.trimEnd().split("\n")
const code = lines.pop()
const body = lines.join("\n")
console.log("HTTP", code)
const data = JSON.parse(body)
console.log("assets", data.assets?.length ?? 0, "total", data.total_inventory_count)