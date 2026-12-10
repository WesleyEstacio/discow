// Fills studio_album.vibrant_color_hex (see drizzle/0026_add_studio_album_vibrant_color.sql)
// for albums saved before it existed. Downloads each cover once and stores its
// most eye-catching color, which tints the giant FROM/TO words. Albums without
// it fall back to their dominant color.
//
// Run after the 0026 migration is applied (add --dry-run to only print). Add
// --all to recalculate every album, e.g. after the color rule changes:
//   node --experimental-strip-types --env-file=.env.local scripts/backfill-studio-album-vibrant-colors.mjs

import { neon } from "@neondatabase/serverless"
import { readCoverColors } from "../src/lib/studio/cover-color-reader.ts"

const COVER_FETCH_TIMEOUT_MS = 5000

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error("Missing DATABASE_URL. Run this with --env-file=.env.local.")

const isDryRun = process.argv.includes("--dry-run")
const recalculatesEveryAlbum = process.argv.includes("--all")
const sql = neon(databaseUrl)

const albumsToUpdate = await sql`
  SELECT id, title, cover_image_url
  FROM studio_album
  WHERE (vibrant_color_hex IS NULL OR ${recalculatesEveryAlbum}) AND cover_image_url LIKE 'https://%'
`

let updatedAlbumCount = 0
for (const album of albumsToUpdate) {
  try {
    const response = await fetch(album.cover_image_url, { signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { vibrantColorHex } = await readCoverColors(Buffer.from(await response.arrayBuffer()))
    console.log(`${album.title}: ${vibrantColorHex ?? "sem cor (capa preto e branco)"}`)
    if (!vibrantColorHex || isDryRun) continue

    await sql`UPDATE studio_album SET vibrant_color_hex = ${vibrantColorHex} WHERE id = ${album.id}`
    updatedAlbumCount += 1
  } catch (error) {
    console.warn(`${album.title}: não deu para ler a capa (${error instanceof Error ? error.message : String(error)})`)
  }
}

console.log(`${isDryRun ? "Prévia" : "Pronto"}: ${updatedAlbumCount} de ${albumsToUpdate.length} álbuns atualizados.`)
