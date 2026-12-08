import { DISCOWS_BRAND_COLORS } from "@/components/brand/brand-colors"
import { DiscowsWordmark } from "@/components/brand/discows-wordmark"
import { SHARE_IMAGE_TEXT_FONT_FAMILY } from "@/lib/share-image/share-image-font-families"
import { truncateAtWordBoundary } from "@/lib/share-image/review-share-card"
import {
  DISCOWS_INSTAGRAM_HANDLE,
  type NineAlbumsPosterTheme,
} from "@/lib/nine-albums/nine-albums-options"

// The two official brand versions: background, ink and the orange accent.
const POSTER_THEME_COLORS: Record<
  NineAlbumsPosterTheme,
  { background: string; ink: string; mutedInk: string; tile: string }
> = {
  dark: { background: DISCOWS_BRAND_COLORS.ink, ink: DISCOWS_BRAND_COLORS.cream, mutedInk: "#B8AE9C", tile: "#1F1D1A" },
  light: { background: DISCOWS_BRAND_COLORS.cream, ink: DISCOWS_BRAND_COLORS.ink, mutedInk: "#5C5346", tile: "#F2E2BD" },
}

const COVER_TILE_SIZE = 300
const COVER_TILE_GAP = 12
const GRID_SIZE = COVER_TILE_SIZE * 3 + COVER_TILE_GAP * 2

export type NineAlbumsStoryAlbum = {
  title: string
  artistName: string
  coverDataUrl: string | null
}

type NineAlbumsStoryCardProps = {
  albums: NineAlbumsStoryAlbum[]
  handle: string
  theme: NineAlbumsPosterTheme
}

function CoverTile({ album, theme }: { album: NineAlbumsStoryAlbum; theme: NineAlbumsPosterTheme }) {
  const colors = POSTER_THEME_COLORS[theme]
  const tileStyle = {
    width: COVER_TILE_SIZE,
    height: COVER_TILE_SIZE,
    borderRadius: 18,
    overflow: "hidden",
    display: "flex",
    backgroundColor: colors.tile,
  } as const

  if (album.coverDataUrl) {
    return (
      <div style={tileStyle}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser */}
        <img src={album.coverDataUrl} alt="" width={COVER_TILE_SIZE} height={COVER_TILE_SIZE} style={{ objectFit: "cover", borderRadius: 18 }} />
      </div>
    )
  }

  return (
    <div
      style={{
        ...tileStyle,
        flexDirection: "column",
        justifyContent: "flex-end",
        padding: 24,
        gap: 6,
      }}
    >
      <div style={{ display: "flex", fontSize: 30, fontWeight: 700, lineHeight: 1.15, color: colors.ink }}>
        {truncateAtWordBoundary(album.title, 40)}
      </div>
      <div style={{ display: "flex", fontSize: 24, color: colors.mutedInk }}>
        {truncateAtWordBoundary(album.artistName, 30)}
      </div>
    </div>
  )
}

export function NineAlbumsStoryCard({ albums, handle, theme }: NineAlbumsStoryCardProps) {
  const colors = POSTER_THEME_COLORS[theme]

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 56,
        backgroundColor: colors.background,
        color: colors.ink,
        fontFamily: SHARE_IMAGE_TEXT_FONT_FAMILY,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28 }}>
        <DiscowsWordmark height={72} inkColor={colors.ink} accentColor={DISCOWS_BRAND_COLORS.orange} />
        <div
          style={{
            display: "flex",
            fontSize: 72,
            fontWeight: 700,
            letterSpacing: -2,
            textAlign: "center",
          }}
        >
          Os 9 álbuns que me fizeram
        </div>
        {handle ? (
          <div style={{ display: "flex", fontSize: 38, color: colors.mutedInk }}>{handle}</div>
        ) : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", width: GRID_SIZE, gap: COVER_TILE_GAP }}>
        {albums.map((album, albumIndex) => (
          <CoverTile key={albumIndex} album={album} theme={theme} />
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <div style={{ display: "flex", fontSize: 34, color: colors.mutedInk }}>Monte os seus em discows.app</div>
        <div
          style={{
            display: "flex",
            padding: "12px 28px",
            borderRadius: 999,
            backgroundColor: DISCOWS_BRAND_COLORS.orange,
            color: DISCOWS_BRAND_COLORS.ink,
            fontSize: 34,
            fontWeight: 700,
          }}
        >
          {DISCOWS_INSTAGRAM_HANDLE}
        </div>
      </div>
    </div>
  )
}
