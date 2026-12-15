import "server-only"
import { and, desc, eq, isNotNull, ne } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { studioAlbums } from "@/lib/db/schema"
import { generateGeminiJson, isGeminiConfigured, type GeminiResponseSchema } from "@/lib/gemini"
import { fetchCoverBytes } from "@/lib/studio/cover-color"
import { readCoverColors } from "@/lib/studio/cover-color-reader"
import { hueGap, measureCoverPaletteShare, readCoverMainColor } from "@/lib/studio/cover-color-share"
import { spotifyMusicProvider } from "@/lib/studio/music-providers/spotify-provider"
import type { ExternalAlbumResult } from "@/lib/studio/music-providers/types"
import { hexToHsl } from "@/lib/studio/slides"

// A cover joins the palette when at least this much of it is in the
// palette's color family (channel ORANGE ≈ 0.98, Malibu ≈ 0.35, a cover with
// only an orange detail ≈ 0.15).
const MIN_PALETTE_SHARE = 0.3
const LIBRARY_ALBUMS_TO_SCAN = 400
const MAX_LIBRARY_CANDIDATES = 24
const LIBRARY_PREFILTER_HUE_GAP_DEGREES = 40
const LIBRARY_PREFILTER_MIN_SATURATION = 0.25
const GEMINI_SUGGESTION_COUNT = 20
// Gemini picks covers loosely (often only a quarter of its ideas really are
// the color), so when too few pass, it gets a second try with the misses.
const GEMINI_ROUNDS = 2
const PARALLEL_LOOKUPS = 3
const SPOTIFY_LOOKUP_ATTEMPTS = 2
const SPOTIFY_RETRY_DELAY_MS = 800

export class ColorMeSuggestionError extends Error {}

export type ColorMeSuggestion = {
  paletteHex: string
  colorNames: { pt: string; en: string } | null
  suggestedAlbumIds: string[]
  geminiStatus: "used" | "not-configured" | "failed"
}

type SeedAlbum = { id: string; title: string; artistNames: string[]; coverImageUrl: string | null }

type PaletteCandidate = { paletteShare: number; artistKey: string } & (
  | { origin: "library"; albumId: string }
  | { origin: "spotify"; album: ExternalAlbumResult; coverBytes: Buffer }
)

const geminiAnswerSchema = z.object({
  colorNamePortuguese: z.string().trim().min(1).max(40),
  colorNameEnglish: z.string().trim().min(1).max(40),
  albums: z
    .array(z.object({ artist: z.string().trim().min(1).max(120), title: z.string().trim().min(1).max(200) }))
    .max(GEMINI_SUGGESTION_COUNT * 2),
})
type GeminiAnswer = z.infer<typeof geminiAnswerSchema>
type GeminiAlbumSuggestion = GeminiAnswer["albums"][number]

const GEMINI_ANSWER_SHAPE: GeminiResponseSchema = {
  type: "OBJECT",
  properties: {
    colorNamePortuguese: { type: "STRING", description: "Nome comum da cor, em minúsculas, em português do Brasil." },
    colorNameEnglish: { type: "STRING", description: "Common color name, lowercase, in English." },
    albums: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { artist: { type: "STRING" }, title: { type: "STRING" } },
        required: ["artist", "title"],
      },
    },
  },
  required: ["colorNamePortuguese", "colorNameEnglish", "albums"],
}

// Spotify names reissues "Low (2017 Remaster)" or "Dirt - 2022 Remaster";
// a post shows the album's plain title.
const RELEASE_EDITION_PATTERN = /\b(remaster(ed)?|deluxe|anniversary|edition|expanded|bonus|version)\b/i

function removeReleaseEditionSuffix(albumTitle: string): string {
  const withoutBracketedEdition = albumTitle.replace(/\s*[([]([^)\]]*)[)\]]\s*$/, (suffix, insideBrackets: string) =>
    RELEASE_EDITION_PATTERN.test(insideBrackets) ? "" : suffix
  )
  const withoutDashedEdition = withoutBracketedEdition.replace(/\s+-\s+([^-]+)$/, (suffix, afterDash: string) =>
    RELEASE_EDITION_PATTERN.test(afterDash) ? "" : suffix
  )
  const cleanTitle = withoutDashedEdition.trim()
  if (!cleanTitle) return albumTitle
  return cleanTitle === albumTitle ? cleanTitle : removeReleaseEditionSuffix(cleanTitle)
}

function normalizeForMatching(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

async function mapWithConcurrency<Item, Result>(
  items: Item[],
  concurrencyLimit: number,
  mapItem: (item: Item) => Promise<Result>
): Promise<Result[]> {
  const results: Result[] = new Array(items.length)
  let nextItemIndex = 0
  async function processNextItems() {
    while (nextItemIndex < items.length) {
      const itemIndex = nextItemIndex
      nextItemIndex += 1
      results[itemIndex] = await mapItem(items[itemIndex]!)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrencyLimit, items.length) }, processNextItems))
  return results
}

function hasColorNearPalette(colorHex: string | null, paletteHue: number): boolean {
  if (!colorHex) return false
  const color = hexToHsl(colorHex)
  return color.saturation >= LIBRARY_PREFILTER_MIN_SATURATION && hueGap(color.hue, paletteHue) <= LIBRARY_PREFILTER_HUE_GAP_DEGREES
}

// The saved colors are only a quick filter; the real check downloads each
// cover and measures how much of it is in the palette.
async function findLibraryCandidates(seedAlbumId: string, paletteHue: number): Promise<{ candidates: PaletteCandidate[]; spotifyIds: Set<string> }> {
  const libraryAlbums = await db
    .select({
      id: studioAlbums.id,
      artistNames: studioAlbums.artistNames,
      coverImageUrl: studioAlbums.coverImageUrl,
      dominantColorHex: studioAlbums.dominantColorHex,
      vibrantColorHex: studioAlbums.vibrantColorHex,
      externalSource: studioAlbums.externalSource,
      externalId: studioAlbums.externalId,
    })
    .from(studioAlbums)
    .where(and(ne(studioAlbums.id, seedAlbumId), isNotNull(studioAlbums.coverImageUrl)))
    .orderBy(desc(studioAlbums.createdAt))
    .limit(LIBRARY_ALBUMS_TO_SCAN)

  const spotifyIds = new Set(libraryAlbums.flatMap((album) => (album.externalSource === "spotify" && album.externalId ? [album.externalId] : [])))
  const likelyAlbums = libraryAlbums
    .filter((album) => hasColorNearPalette(album.dominantColorHex, paletteHue) || hasColorNearPalette(album.vibrantColorHex, paletteHue))
    .slice(0, MAX_LIBRARY_CANDIDATES)

  const measuredAlbums = await mapWithConcurrency(likelyAlbums, PARALLEL_LOOKUPS, async (album): Promise<PaletteCandidate | null> => {
    const coverBytes = await fetchCoverBytes(album.coverImageUrl)
    if (!coverBytes) return null
    return {
      origin: "library",
      albumId: album.id,
      artistKey: normalizeForMatching(album.artistNames[0] ?? ""),
      paletteShare: await measureCoverPaletteShare(coverBytes, paletteHue),
    }
  })
  return { candidates: measuredAlbums.filter((candidate) => candidate !== null), spotifyIds }
}

async function askGeminiForAlbums(
  seedAlbum: SeedAlbum,
  seedCoverBytes: Buffer,
  paletteHex: string,
  albumsAlreadyTried: GeminiAlbumSuggestion[]
): Promise<GeminiAnswer> {
  const prompt = [
    `Você é curador de um perfil de Instagram sobre discos. O post "Color Me Discows" mostra álbuns cujas capas são da mesma cor.`,
    `A imagem é a capa de "${seedAlbum.title}", de ${seedAlbum.artistNames.join(", ")}. A cor principal dela é próxima de ${paletteHex}.`,
    `Sugira ${GEMINI_SUGGESTION_COUNT} outros álbuns reais, lançados oficialmente e disponíveis no Spotify, cuja capa frontal seja predominantemente dessa mesma família de cor (não apenas um detalhe).`,
    `Pense na imagem da capa, não no título nem no nome do álbum: só inclua um disco se, olhando a capa, a primeira impressão for essa cor, no fundo ou na maior parte da imagem. Capas pretas, brancas, cinzas, fotos de tons neutros ou capas com muitas cores não servem.`,
    ...(albumsAlreadyTried.length
      ? [`Estes já foram considerados e não podem se repetir: ${albumsAlreadyTried.map((album) => `${album.artist} - ${album.title}`).join("; ")}.`]
      : []),
    `Varie artistas (no máximo um álbum por artista, e nenhum de ${seedAlbum.artistNames.join(", ")}), épocas e gêneros, misturando discos conhecidos com outros menos óbvios.`,
    `Evite capas com nudez, violência explícita ou qualquer coisa que o Instagram possa restringir.`,
    `Use o título e o nome do artista exatamente como aparecem no Spotify. Se não tiver certeza de que um álbum existe ou de como é a capa, não o inclua.`,
    `Diga também o nome comum dessa cor, em minúsculas, em português e em inglês.`,
  ].join("\n")

  return generateGeminiJson({
    parts: [{ inlineData: { mimeType: "image/jpeg", data: seedCoverBytes.toString("base64") } }, { text: prompt }],
    responseSchema: GEMINI_ANSWER_SHAPE,
    outputSchema: geminiAnswerSchema,
  })
}

// Gemini only suggests names; each one must be found on Spotify, by the same
// artist, before it can enter a post. Albums Gemini made up are dropped here.
async function searchSpotifyWithRetry(suggestion: GeminiAlbumSuggestion): Promise<ExternalAlbumResult[]> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await spotifyMusicProvider.searchAlbums({ text: suggestion.title, artist: suggestion.artist, year: "", genre: "" })
    } catch (error) {
      if (attempt >= SPOTIFY_LOOKUP_ATTEMPTS) throw error
      await new Promise((resolve) => setTimeout(resolve, SPOTIFY_RETRY_DELAY_MS))
    }
  }
}

async function findOnSpotify(suggestion: GeminiAlbumSuggestion): Promise<ExternalAlbumResult | null> {
  try {
    const results = await searchSpotifyWithRetry(suggestion)
    const suggestedTitleKey = normalizeForMatching(suggestion.title)
    const suggestedArtistKey = normalizeForMatching(suggestion.artist)
    return (
      results.find((result) => {
        const resultTitleKey = normalizeForMatching(result.title)
        const isSameArtist = result.artistNames.some((artistName) => {
          const artistKey = normalizeForMatching(artistName)
          return artistKey.length > 0 && (artistKey === suggestedArtistKey || suggestedArtistKey.includes(artistKey))
        })
        const isSameTitle = resultTitleKey.length > 0 && (resultTitleKey.startsWith(suggestedTitleKey) || suggestedTitleKey.startsWith(resultTitleKey))
        return Boolean(result.coverImageUrl) && isSameArtist && isSameTitle
      }) ?? null
    )
  } catch (error) {
    console.warn("Could not look up a suggested album on Spotify", error)
    return null
  }
}

async function findGeminiCandidates(
  suggestions: GeminiAlbumSuggestion[],
  paletteHue: number,
  spotifyIdsInLibrary: Set<string>
): Promise<PaletteCandidate[]> {
  const measuredAlbums = await mapWithConcurrency(suggestions, PARALLEL_LOOKUPS, async (suggestion): Promise<PaletteCandidate | null> => {
    const album = await findOnSpotify(suggestion)
    if (!album || spotifyIdsInLibrary.has(album.externalId)) return null
    const coverBytes = await fetchCoverBytes(album.coverImageUrl)
    if (!coverBytes) return null
    return {
      origin: "spotify",
      album,
      coverBytes,
      artistKey: normalizeForMatching(album.artistNames[0] ?? ""),
      paletteShare: await measureCoverPaletteShare(coverBytes, paletteHue),
    }
  })
  return measuredAlbums.filter((candidate) => candidate !== null)
}

function pickBestCandidates(candidates: PaletteCandidate[], seedArtistKeys: Set<string>, albumCount: number): PaletteCandidate[] {
  const usedArtistKeys = new Set(seedArtistKeys)
  const pickedCandidates: PaletteCandidate[] = []
  for (const candidate of candidates.toSorted((first, second) => second.paletteShare - first.paletteShare)) {
    if (pickedCandidates.length >= albumCount) break
    if (candidate.paletteShare < MIN_PALETTE_SHARE || usedArtistKeys.has(candidate.artistKey)) continue
    usedArtistKeys.add(candidate.artistKey)
    pickedCandidates.push(candidate)
  }
  return pickedCandidates
}

async function saveSpotifyAlbum(album: ExternalAlbumResult, coverBytes: Buffer): Promise<string> {
  const [insertedAlbum] = await db
    .insert(studioAlbums)
    .values({
      title: removeReleaseEditionSuffix(album.title),
      artistNames: album.artistNames,
      releaseYear: album.releaseYear,
      coverImageUrl: album.coverImageUrl,
      coverSource: album.coverSource,
      ...(await readCoverColors(coverBytes)),
      genres: album.genres,
      spotifyUrl: album.spotifyUrl,
      externalSource: album.source,
      externalId: album.externalId,
    })
    .onConflictDoNothing({ target: [studioAlbums.externalSource, studioAlbums.externalId] })
    .returning({ id: studioAlbums.id })
  if (insertedAlbum) return insertedAlbum.id

  const [existingAlbum] = await db
    .select({ id: studioAlbums.id })
    .from(studioAlbums)
    .where(and(eq(studioAlbums.externalSource, album.source), eq(studioAlbums.externalId, album.externalId)))
    .limit(1)
  if (!existingAlbum) throw new Error("Suggested album was neither inserted nor found")
  return existingAlbum.id
}

// From one record the admin picked, finds others whose covers share its
// color: albums already in the library plus Gemini's ideas, every one checked
// on Spotify and by measuring its real cover. Chosen Spotify albums are saved
// to the library, so they can be used in the post. The palette comes from
// the seed cover, unless the admin already picked a color: a cover can be
// mostly skin or sky while the admin wants its other color.
export async function suggestColorMeAlbums(
  seedAlbumId: string,
  albumsToSuggest: number,
  chosenPaletteHex: string | null
): Promise<ColorMeSuggestion> {
  const [seedAlbum] = await db
    .select({ id: studioAlbums.id, title: studioAlbums.title, artistNames: studioAlbums.artistNames, coverImageUrl: studioAlbums.coverImageUrl })
    .from(studioAlbums)
    .where(eq(studioAlbums.id, seedAlbumId))
    .limit(1)
  if (!seedAlbum) throw new ColorMeSuggestionError("Esse disco não está mais na biblioteca.")

  const seedCoverBytes = await fetchCoverBytes(seedAlbum.coverImageUrl)
  if (!seedCoverBytes) throw new ColorMeSuggestionError("Não foi possível abrir a capa desse disco. Escolha outro para começar.")
  const paletteColor = chosenPaletteHex
    ? { hue: hexToHsl(chosenPaletteHex).hue, hex: chosenPaletteHex }
    : await readCoverMainColor(seedCoverBytes)
  if (!paletteColor || ("shareOfCover" in paletteColor && paletteColor.shareOfCover < MIN_PALETTE_SHARE)) {
    throw new ColorMeSuggestionError("A capa desse disco não tem uma cor que domine a imagem. Escolha a cor da paleta à mão ou comece por uma capa mais colorida.")
  }

  const askGemini = (albumsAlreadyTried: GeminiAlbumSuggestion[]): Promise<GeminiAnswer | null> =>
    isGeminiConfigured()
      ? askGeminiForAlbums(seedAlbum, seedCoverBytes, paletteColor.hex, albumsAlreadyTried).catch((error: unknown) => {
          console.error("Gemini album suggestion failed", error)
          return null
        })
      : Promise.resolve(null)
  const [library, geminiAnswer] = await Promise.all([findLibraryCandidates(seedAlbum.id, paletteColor.hue), askGemini([])])

  const seedArtistKeys = new Set(seedAlbum.artistNames.map(normalizeForMatching))
  const geminiCandidates: PaletteCandidate[] = []
  const albumsAlreadyTried: GeminiAlbumSuggestion[] = []
  const knownSpotifyIds = new Set(library.spotifyIds)
  let roundAnswer = geminiAnswer
  for (let round = 1; roundAnswer; round += 1) {
    albumsAlreadyTried.push(...roundAnswer.albums)
    const roundCandidates = await findGeminiCandidates(roundAnswer.albums, paletteColor.hue, knownSpotifyIds)
    for (const candidate of roundCandidates) if (candidate.origin === "spotify") knownSpotifyIds.add(candidate.album.externalId)
    geminiCandidates.push(...roundCandidates)
    const hasEnoughAlbums = pickBestCandidates([...library.candidates, ...geminiCandidates], seedArtistKeys, albumsToSuggest).length >= albumsToSuggest
    if (hasEnoughAlbums || round >= GEMINI_ROUNDS) break
    roundAnswer = await askGemini(albumsAlreadyTried)
  }

  const pickedCandidates = pickBestCandidates([...library.candidates, ...geminiCandidates], seedArtistKeys, albumsToSuggest)
  const suggestedAlbumIds = await Promise.all(
    pickedCandidates.map((candidate) => (candidate.origin === "library" ? candidate.albumId : saveSpotifyAlbum(candidate.album, candidate.coverBytes)))
  )

  return {
    paletteHex: paletteColor.hex,
    colorNames: geminiAnswer ? { pt: geminiAnswer.colorNamePortuguese.toLowerCase(), en: geminiAnswer.colorNameEnglish.toLowerCase() } : null,
    suggestedAlbumIds,
    geminiStatus: !isGeminiConfigured() ? "not-configured" : geminiAnswer ? "used" : "failed",
  }
}
