import "server-only"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { studioAlbums } from "@/lib/db/schema"
import { generateGeminiJson, isGeminiConfigured, type GeminiResponseSchema } from "@/lib/gemini"
import { fetchCoverBytes } from "@/lib/studio/cover-color"
import { readCoverColors } from "@/lib/studio/cover-color-reader"
import { measureCoverPaletteShare, readCoverMainColor } from "@/lib/studio/cover-color-share"
import { spotifyMusicProvider } from "@/lib/studio/music-providers/spotify-provider"
import type { ExternalAlbumResult } from "@/lib/studio/music-providers/types"
import { hexToHsl } from "@/lib/studio/slides"

// A cover joins the palette when at least this much of it is in the
// palette's color family (channel ORANGE ≈ 0.98, Malibu ≈ 0.35, a cover with
// only an orange detail ≈ 0.15).
const MIN_PALETTE_SHARE = 0.3
// The first record is the admin's own pick, so its color only has to stand
// out (the banana on The Velvet Underground & Nico ≈ 0.16). Below this the
// cover is black, white or gray and has no color to follow.
const MIN_SEED_COLOR_SHARE = 0.05
const GEMINI_SUGGESTION_COUNT = 20
// Gemini picks covers loosely (often only a quarter of its ideas really are
// the color), so when too few pass, it gets another try with the misses.
const GEMINI_ROUNDS = 3
// The whole search must fit in the page's 60 s limit: Gemini gets up to 42 s
// in all, a new round only starts in its first 25 s, and the rest is left
// for Spotify, measuring covers and saving.
const GEMINI_TIME_LIMIT_MS = 42_000
const NEW_ROUND_TIME_LIMIT_MS = 25_000
const PARALLEL_LOOKUPS = 3
const SPOTIFY_LOOKUP_ATTEMPTS = 2
const SPOTIFY_RETRY_DELAY_MS = 800

export class ColorMeSuggestionError extends Error {}

export type ColorMeSuggestion = {
  paletteHex: string
  colorNames: { pt: string; en: string }
  suggestedAlbumIds: string[]
}

type SeedAlbum = { id: string; title: string; artistNames: string[]; coverImageUrl: string | null }

type PaletteCandidate = { paletteShare: number; artistKey: string; album: ExternalAlbumResult; coverBytes: Buffer }

// Albums already in the library are never suggested: the point is to bring
// new covers in. They are recognized by Spotify id or by artist and title.
type LibraryAlbumKeys = { spotifyIds: Set<string>; artistAndTitleKeys: Set<string> }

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

function artistAndTitleKey(artistName: string, albumTitle: string): string {
  return `${normalizeForMatching(artistName)}|${normalizeForMatching(removeReleaseEditionSuffix(albumTitle))}`
}

async function readLibraryAlbumKeys(): Promise<LibraryAlbumKeys> {
  const libraryAlbums = await db
    .select({
      title: studioAlbums.title,
      artistNames: studioAlbums.artistNames,
      externalSource: studioAlbums.externalSource,
      externalId: studioAlbums.externalId,
    })
    .from(studioAlbums)
  return {
    spotifyIds: new Set(libraryAlbums.flatMap((album) => (album.externalSource === "spotify" && album.externalId ? [album.externalId] : []))),
    artistAndTitleKeys: new Set(libraryAlbums.map((album) => artistAndTitleKey(album.artistNames[0] ?? "", album.title))),
  }
}

function isInLibrary(album: ExternalAlbumResult, libraryAlbumKeys: LibraryAlbumKeys): boolean {
  return (
    libraryAlbumKeys.spotifyIds.has(album.externalId) ||
    libraryAlbumKeys.artistAndTitleKeys.has(artistAndTitleKey(album.artistNames[0] ?? "", album.title))
  )
}

async function askGeminiForAlbums(
  seedAlbum: SeedAlbum,
  seedCoverBytes: Buffer,
  paletteHex: string,
  albumsAlreadyTried: GeminiAlbumSuggestion[],
  giveUpSignal: AbortSignal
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
    giveUpSignal,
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
  albumsToSkip: LibraryAlbumKeys
): Promise<PaletteCandidate[]> {
  const measuredAlbums = await mapWithConcurrency(suggestions, PARALLEL_LOOKUPS, async (suggestion): Promise<PaletteCandidate | null> => {
    const album = await findOnSpotify(suggestion)
    if (!album || isInLibrary(album, albumsToSkip)) return null
    const coverBytes = await fetchCoverBytes(album.coverImageUrl)
    if (!coverBytes) return null
    return {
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

// From one record the admin picked, finds new records whose covers share
// its color: Gemini suggests them, each is checked on Spotify and by
// measuring its real cover, and none may already be in the library. The
// chosen ones are saved to the library, so they can be used in the post. The palette comes from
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
  if (!paletteColor || ("shareOfCover" in paletteColor && paletteColor.shareOfCover < MIN_SEED_COLOR_SHARE)) {
    throw new ColorMeSuggestionError(
      "A capa desse disco é quase toda preta, branca ou cinza, então não dá para tirar a cor dela. Escolha a cor da paleta no campo de cor e peça de novo."
    )
  }

  if (!isGeminiConfigured()) {
    throw new ColorMeSuggestionError("A busca de discos novos precisa do Gemini, que ainda não está configurado no servidor (GEMINI_API_KEY).")
  }

  const geminiGiveUpSignal = AbortSignal.timeout(GEMINI_TIME_LIMIT_MS)
  const askGemini = (albumsAlreadyTried: GeminiAlbumSuggestion[]): Promise<GeminiAnswer | null> =>
    askGeminiForAlbums(seedAlbum, seedCoverBytes, paletteColor.hex, albumsAlreadyTried, geminiGiveUpSignal).catch((error: unknown) => {
      console.error("Gemini album suggestion failed", error)
      return null
    })
  const searchStartedAt = Date.now()
  const [albumsToSkip, firstAnswer] = await Promise.all([readLibraryAlbumKeys(), askGemini([])])
  if (!firstAnswer) throw new ColorMeSuggestionError("O Gemini não respondeu agora. Tente de novo em instantes.")

  const seedArtistKeys = new Set(seedAlbum.artistNames.map(normalizeForMatching))
  const candidates: PaletteCandidate[] = []
  const albumsAlreadyTried: GeminiAlbumSuggestion[] = []
  let roundAnswer: GeminiAnswer | null = firstAnswer
  for (let round = 1; roundAnswer; round += 1) {
    albumsAlreadyTried.push(...roundAnswer.albums)
    const roundCandidates = await findGeminiCandidates(roundAnswer.albums, paletteColor.hue, albumsToSkip)
    for (const candidate of roundCandidates) albumsToSkip.spotifyIds.add(candidate.album.externalId)
    candidates.push(...roundCandidates)
    const hasEnoughAlbums = pickBestCandidates(candidates, seedArtistKeys, albumsToSuggest).length >= albumsToSuggest
    const hasTimeForAnotherRound = Date.now() - searchStartedAt < NEW_ROUND_TIME_LIMIT_MS
    if (hasEnoughAlbums || round >= GEMINI_ROUNDS || !hasTimeForAnotherRound) break
    roundAnswer = await askGemini(albumsAlreadyTried)
  }

  const pickedCandidates = pickBestCandidates(candidates, seedArtistKeys, albumsToSuggest)
  const suggestedAlbumIds = await Promise.all(pickedCandidates.map((candidate) => saveSpotifyAlbum(candidate.album, candidate.coverBytes)))

  return {
    paletteHex: paletteColor.hex,
    colorNames: { pt: firstAnswer.colorNamePortuguese.toLowerCase(), en: firstAnswer.colorNameEnglish.toLowerCase() },
    suggestedAlbumIds,
  }
}
