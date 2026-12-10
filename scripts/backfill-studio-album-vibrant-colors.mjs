// One-off backfill for Studio albums saved before studio_album.vibrant_color_hex
// existed (see drizzle/0026_add_studio_album_vibrant_color.sql). Downloads each
// cover once and stores its vivid color, which tints the giant FROM/TO words.
// Until this runs, those albums fall back to their dominant color.
//
// Run once, after the 0026 migration is applied (add --dry-run to only print):
//   node --experimental-strip-types --env-file=.env.local scripts/backfill-studio-album-vibrant-colors.mjs

import { neon } from "@neondatabase/serverless"
import { readCoverColors } from "../src/lib/studio/cover-color-reader.ts"

const COVER_FETCH_TIMEOUT_MS = 5000

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error("Missing DATABASE_URL. Run this with --env-file=.env.local.")

const isDryRun = process.argv.includes("--dry-run")
const sql = neon(databaseUrl)

const albumsWithoutVibrantColor = await sql`
  SELECT id, title, cover_image_url
  FROM studio_album
  WHERE vibrant_color_hex IS NULL AND cover_image_url LIKE 'https://%'
`

let updatedAlbumCount = 0
for (const album of albumsWithoutVibrantColor) {
  try {
    const response = await fetch(album.cover_image_url, { signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { vibrantColorHex } = await readCoverColors(Buffer.from(await response.arrayBuffer()))
    console.log(`${album.title}: ${vibrantColorHex ?? "sem cor viva (capa sem cor)"}`)
    if (!vibrantColorHex || isDryRun) continue

    await sql`UPDATE studio_album SET vibrant_color_hex = ${vibrantColorHex} WHERE id = ${album.id}`
    updatedAlbumCount += 1
  } catch (error) {
    console.warn(`${album.title}: não deu para ler a capa (${error instanceof Error ? error.message : String(error)})`)
  }
}

console.log(`${isDryRun ? "Prévia" : "Pronto"}: ${updatedAlbumCount} de ${albumsWithoutVibrantColor.length} álbuns atualizados.`)
