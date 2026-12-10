import { register } from "node:module"
import { pathToFileURL } from "node:url"

register(new URL("./ts-resolve.mjs", import.meta.url).href, {
  parentURL: import.meta.url,
})
