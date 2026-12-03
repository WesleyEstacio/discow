import type { NineAlbumsPick } from "@/lib/nine-albums/nine-albums-options"

// Runs in the visitor's browser: MusicBrainz allows cross-origin requests
// and limits each IP to about one search per second, so every visitor uses
// their own quota instead of the server's.
const MUSICBRAINZ_RELEASE_GROUP_SEARCH_URL = "https://musicbrainz.org/ws/2/release-group/"
const SEARCH_RESULT_LIMIT = 25
const PICKABLE_PRIMARY_TYPES = new Set(["Album", "EP"])

type MusicBrainzReleaseGroup = {
  id: string
  title: string
  "primary-type"?: string
  "secondary-types"?: string[]
  "first-release-date"?: string
  "artist-credit"?: { name: string; joinphrase?: string }[]
}

export class MusicBrainzBusyError extends Error {}

function joinArtistCredits(artistCredits: MusicBrainzReleaseGroup["artist-credit"]): string {
  return (artistCredits ?? [])
    .map((artistCredit) => `${artistCredit.name}${artistCredit.joinphrase ?? ""}`)
    .join("")
    .trim()
}

function parseReleaseYear(firstReleaseDate: string | undefined): number | null {
  const releaseYear = Number(firstReleaseDate?.slice(0, 4))
  return Number.isInteger(releaseYear) && releaseYear > 0 ? releaseYear : null
}

const ARTICLES_IGNORED_WHEN_MATCHING = new Set(["the", "a", "an", "o", "os", "as"])

// "beatles abbey road" must still match the artist "The Beatles".
function normalizeForMatching(text: string): string {
  const words = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !ARTICLES_IGNORED_WHEN_MATCHING.has(word))
  return ` ${words.join(" ")} `
}

// MusicBrainz ranks tributes and covers ("Plays Fleetwood Mac's Rumours")
// above the original record, so results whose own artist and title appear
// in what the visitor typed move up, and compilations, live albums and
// demos move down. Ties keep MusicBrainz's order.
function rankByMatchWithSearchText(
  releaseGroups: MusicBrainzReleaseGroup[],
  searchText: string
): MusicBrainzReleaseGroup[] {
  const normalizedSearchText = normalizeForMatching(searchText)

  function matchScore(releaseGroup: MusicBrainzReleaseGroup): number {
    const artistAppearsInSearch = normalizedSearchText.includes(
      normalizeForMatching(joinArtistCredits(releaseGroup["artist-credit"]))
    )
    const titleAppearsInSearch = normalizedSearchText.includes(normalizeForMatching(releaseGroup.title))
    const isOriginalStudioRelease = (releaseGroup["secondary-types"] ?? []).length === 0

    return (artistAppearsInSearch ? 4 : 0) + (titleAppearsInSearch ? 2 : 0) + (isOriginalStudioRelease ? 1 : 0)
  }

  return releaseGroups
    .map((releaseGroup, originalIndex) => ({ releaseGroup, originalIndex, score: matchScore(releaseGroup) }))
    .sort((first, second) => second.score - first.score || first.originalIndex - second.originalIndex)
    .map(({ releaseGroup }) => releaseGroup)
}

export async function searchMusicBrainzAlbums(
  searchText: string,
  abortSignal: AbortSignal
): Promise<NineAlbumsPick[]> {
  const searchParams = new URLSearchParams({
    query: searchText,
    dismax: "true",
    fmt: "json",
    limit: String(SEARCH_RESULT_LIMIT),
  })

  const response = await fetch(`${MUSICBRAINZ_RELEASE_GROUP_SEARCH_URL}?${searchParams}`, {
    headers: { Accept: "application/json" },
    signal: abortSignal,
  })

  if (response.status === 503) throw new MusicBrainzBusyError()
  if (!response.ok) throw new Error(`MusicBrainz respondeu ${response.status}`)

  const searchResult = (await response.json()) as { "release-groups"?: MusicBrainzReleaseGroup[] }
  const pickableReleaseGroups = (searchResult["release-groups"] ?? []).filter((releaseGroup) =>
    PICKABLE_PRIMARY_TYPES.has(releaseGroup["primary-type"] ?? "")
  )

  return rankByMatchWithSearchText(pickableReleaseGroups, searchText).map((releaseGroup) => ({
    releaseGroupId: releaseGroup.id,
    title: releaseGroup.title,
    artistName: joinArtistCredits(releaseGroup["artist-credit"]),
    releaseYear: parseReleaseYear(releaseGroup["first-release-date"]),
  }))
}
