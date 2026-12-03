export const NINE_ALBUMS_SLOT_COUNT = 9

export const NINE_ALBUMS_STORY_SIZE = { width: 1080, height: 1920 } as const

export const NINE_ALBUMS_POSTER_THEMES = ["dark", "light"] as const

export type NineAlbumsPosterTheme = (typeof NINE_ALBUMS_POSTER_THEMES)[number]

export const NINE_ALBUMS_POSTER_THEME_LABELS: Record<NineAlbumsPosterTheme, string> = {
  dark: "Escuro",
  light: "Claro",
}

export const NINE_ALBUMS_MAX_HANDLE_LENGTH = 40

export const NINE_ALBUMS_MAX_TEXT_LENGTH = 200

export const DISCOWS_INSTAGRAM_HANDLE = "@discows.app"

export type NineAlbumsPick = {
  releaseGroupId: string
  title: string
  artistName: string
  releaseYear: number | null
}

export type NineAlbumsPosterRequest = {
  albums: Pick<NineAlbumsPick, "releaseGroupId" | "title" | "artistName">[]
  handle: string
  theme: NineAlbumsPosterTheme
}

const COVER_ART_ARCHIVE_RELEASE_GROUP_URL = "https://coverartarchive.org/release-group"

export function buildCoverArtArchiveUrl(releaseGroupId: string, size: 250 | 500): string {
  return `${COVER_ART_ARCHIVE_RELEASE_GROUP_URL}/${releaseGroupId}/front-${size}`
}
