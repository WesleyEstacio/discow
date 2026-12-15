import "server-only"
import { readCoverColors, type CoverColors } from "@/lib/studio/cover-color-reader"

const COVER_FETCH_TIMEOUT_MS = 5000
const MAX_COVER_BYTES = 5 * 1024 * 1024

const NO_COVER_COLORS: CoverColors = { dominantColorHex: null, vibrantColorHex: null }

// Best effort: null when the cover can't be fetched or is too large.
export async function fetchCoverBytes(coverImageUrl: string | null): Promise<Buffer | null> {
  if (!coverImageUrl?.startsWith("https://")) return null

  try {
    const response = await fetch(coverImageUrl, {
      signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS),
    })
    if (!response.ok) return null

    const coverBytes = Buffer.from(await response.arrayBuffer())
    return coverBytes.byteLength > MAX_COVER_BYTES ? null : coverBytes
  } catch (error) {
    console.warn("Could not fetch cover", error)
    return null
  }
}

// The dominant color backs the "Color Me Discows" picker; the vibrant color
// tints the giant FROM/TO words. Best effort: a cover that can't be fetched
// or decoded just has no colors and can still be chosen by hand.
export async function findCoverColors(coverImageUrl: string | null): Promise<CoverColors> {
  const coverBytes = await fetchCoverBytes(coverImageUrl)
  if (!coverBytes) return NO_COVER_COLORS

  try {
    return await readCoverColors(coverBytes)
  } catch (error) {
    console.warn("Could not read cover colors", error)
    return NO_COVER_COLORS
  }
}
