import { NextResponse } from "next/server"
import { ImageResponse } from "next/og"
import { z } from "zod"
import { checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit"
import { NineAlbumsStoryCard, type NineAlbumsStoryAlbum } from "@/lib/share-image/nine-albums-story-card"
import { getShareImageFonts } from "@/lib/share-image/share-image-fonts"
import {
  NINE_ALBUMS_MAX_HANDLE_LENGTH,
  NINE_ALBUMS_MAX_TEXT_LENGTH,
  NINE_ALBUMS_POSTER_THEMES,
  NINE_ALBUMS_SLOT_COUNT,
  NINE_ALBUMS_STORY_SIZE,
  buildCoverArtArchiveUrl,
} from "@/lib/nine-albums/nine-albums-options"

const MAX_REQUEST_BODY_BYTES = 8_000
const COVER_FETCH_TIMEOUT_MS = 8_000
const MAX_COVER_BYTES = 3_000_000

const posterRequestSchema = z.object({
  albums: z
    .array(
      z.object({
        releaseGroupId: z.uuid(),
        title: z.string().trim().min(1).max(NINE_ALBUMS_MAX_TEXT_LENGTH),
        artistName: z.string().trim().max(NINE_ALBUMS_MAX_TEXT_LENGTH),
      })
    )
    .length(NINE_ALBUMS_SLOT_COUNT),
  handle: z.string().trim().max(NINE_ALBUMS_MAX_HANDLE_LENGTH),
  theme: z.enum(NINE_ALBUMS_POSTER_THEMES),
})

// Covers are always fetched from Cover Art Archive by release-group id -
// never from a URL the visitor sends - and inlined so one missing cover
// becomes a text tile instead of breaking the whole image.
async function fetchCoverAsDataUrl(releaseGroupId: string): Promise<string | null> {
  try {
    const response = await fetch(buildCoverArtArchiveUrl(releaseGroupId, 500), {
      redirect: "follow",
      signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS),
    })
    const contentType = response.headers.get("content-type") ?? ""
    if (!response.ok || !contentType.startsWith("image/")) return null

    const coverBytes = Buffer.from(await response.arrayBuffer())
    if (coverBytes.byteLength > MAX_COVER_BYTES) return null

    return `data:${contentType};base64,${coverBytes.toString("base64")}`
  } catch {
    return null
  }
}

export async function POST(request: Request) {
  const rateLimit = checkRateLimit(request, { key: "share:nine-albums", limit: 10 })
  if (!rateLimit.success) return rateLimitExceededResponse(rateLimit.resetAt)

  const requestBody = await request.text()
  if (requestBody.length > MAX_REQUEST_BODY_BYTES) {
    return NextResponse.json({ error: "Pedido grande demais." }, { status: 413 })
  }

  let parsedJson: unknown
  try {
    parsedJson = JSON.parse(requestBody)
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 })
  }

  const parsedRequest = posterRequestSchema.safeParse(parsedJson)
  if (!parsedRequest.success) {
    return NextResponse.json({ error: "Escolha os 9 álbuns antes de gerar a imagem." }, { status: 400 })
  }

  const { albums, handle, theme } = parsedRequest.data
  const [coverDataUrls, fonts] = await Promise.all([
    Promise.all(albums.map((album) => fetchCoverAsDataUrl(album.releaseGroupId))),
    getShareImageFonts(),
  ])

  const storyAlbums: NineAlbumsStoryAlbum[] = albums.map((album, albumIndex) => ({
    title: album.title,
    artistName: album.artistName,
    coverDataUrl: coverDataUrls[albumIndex] ?? null,
  }))

  return new ImageResponse(<NineAlbumsStoryCard albums={storyAlbums} handle={handle} theme={theme} />, {
    ...NINE_ALBUMS_STORY_SIZE,
    fonts,
    headers: { "Cache-Control": "no-store" },
  })
}
