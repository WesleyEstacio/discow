import { createEmptySlide, MAX_ALBUMS_PER_COVER_SLIDE, perceivedLuminance, type StudioSlide } from "@/lib/studio/slides"
import {
  buildHashtags,
  createVariantPicker,
  describeAlbumLine,
  editorPlaceholder,
} from "@/lib/studio/templates/template-helpers"
import { COMMON_SETTING_FIELDS, type StudioTemplate, type TemplateAlbum } from "@/lib/studio/templates/types"

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/
const DEFAULT_PALETTE_HEX = "#FF6B1A"
const MIN_ALBUMS = 3
const MAX_ALBUMS = 8
// A cover with no known color sits in the middle of the light-to-dark order.
const UNKNOWN_COVER_LUMINANCE = 0.5

const COPY = {
  pt: {
    coverHeadline: "Color me Discows",
    albumCountWords: { 3: "Três", 4: "Quatro", 5: "Cinco", 6: "Seis", 7: "Sete", 8: "Oito" },
    coverBody: (albumCountWord: string, colorName: string) => `${albumCountWord} discos em ${colorName}, do claro ao escuro.`,
    ctaHeadline: ["Qual cor a gente toca na próxima?", "Que cor vem depois dessa?"],
    ctaBody: "Conta nos comentários e salva essa paleta.",
    captionOpening: [
      (colorName: string) => `Color Me Discows: ${colorName}.`,
      (colorName: string) => `Uma paleta inteira em ${colorName}, do claro ao escuro.`,
    ],
    captionWhy: "Escreva aqui o que essa cor diz sobre esses discos",
  },
  en: {
    coverHeadline: "Color me Discows",
    albumCountWords: { 3: "Three", 4: "Four", 5: "Five", 6: "Six", 7: "Seven", 8: "Eight" },
    coverBody: (albumCountWord: string, colorName: string) => `${albumCountWord} records in ${colorName}, from light to dark.`,
    ctaHeadline: ["Which color should we play next?", "What color comes next?"],
    ctaBody: "Tell us in the comments and save this palette.",
    captionOpening: [
      (colorName: string) => `Color Me Discows: ${colorName}.`,
      (colorName: string) => `A whole palette in ${colorName}, from light to dark.`,
    ],
    captionWhy: "Write what this color says about these records",
  },
} as const

type AlbumCount = keyof (typeof COPY)["pt"]["albumCountWords"]

function isAlbumCount(albumCount: number): albumCount is AlbumCount {
  return albumCount >= MIN_ALBUMS && albumCount <= MAX_ALBUMS
}

function coverLuminance(album: TemplateAlbum): number {
  const coverHex = album.vibrantColorHex ?? album.dominantColorHex
  return coverHex ? perceivedLuminance(coverHex) : UNKNOWN_COVER_LUMINANCE
}

// The carousel gradient runs from light to dark, so the records follow it.
function sortFromLightestToDarkestCover(albums: TemplateAlbum[]): TemplateAlbum[] {
  return albums.toSorted((firstAlbum, secondAlbum) => coverLuminance(secondAlbum) - coverLuminance(firstAlbum))
}

// With more records than fit on the cover, it keeps an even spread of the
// palette instead of only the lightest covers.
function pickCoverFanAlbums(sortedAlbums: TemplateAlbum[]): TemplateAlbum[] {
  if (sortedAlbums.length <= MAX_ALBUMS_PER_COVER_SLIDE) return sortedAlbums
  const lastIndex = sortedAlbums.length - 1
  return Array.from(
    { length: MAX_ALBUMS_PER_COVER_SLIDE },
    (_, fanIndex) => sortedAlbums[Math.round((fanIndex * lastIndex) / (MAX_ALBUMS_PER_COVER_SLIDE - 1))]!
  )
}

export const colorMeDiscowsPanoramaTemplate: StudioTemplate = {
  key: "color-me-discows-panorama",
  name: "Color Me Discows",
  tagline: "Discos com capas da mesma cor, num degradê que atravessa o carrossel.",
  objective: "Mostrar álbuns para ouvir a partir da cor das capas.",
  slideStructure: [
    "Capa com os discos abertos em leque",
    "Um disco por slide, da capa mais clara para a mais escura",
    "Vinil com o focinho da Discows e a pergunta final",
  ],
  isAvailable: true,
  defaultIdentityKey: "color-panorama",
  albumSlots: [
    {
      key: "albums",
      label: "Discos da paleta",
      description: `De ${MIN_ALBUMS} a ${MAX_ALBUMS} discos com capas dessa cor. Marque um e use "Completar com a mesma cor" para o studio buscar discos novos, fora da biblioteca. Entram em ordem da capa mais clara para a mais escura.`,
      minAlbums: MIN_ALBUMS,
      maxAlbums: MAX_ALBUMS,
      sortByColorSetting: "colorHex",
      suggestsAlbumsByCoverColor: { paletteSettingKey: "colorHex", colorNameSettingKey: "colorName", albumCount: 6 },
    },
  ],
  settingFields: [
    {
      key: "colorHex",
      label: "Cor da paleta",
      appearsIn: "Degradê do carrossel e ordem das capas na etapa 2",
      kind: "color",
      required: true,
      defaultValue: DEFAULT_PALETTE_HEX,
    },
    {
      key: "colorName",
      label: "Nome da cor",
      appearsIn: "Texto da capa e legenda",
      description: "Escreva no idioma do post, em minúsculas.",
      kind: "text",
      required: true,
      placeholder: "Ex.: laranja",
    },
    ...COMMON_SETTING_FIELDS,
  ],
  buildCarousel({ albumsBySlot, settings, language, variantSeed }) {
    const copy = COPY[language]
    const pick = createVariantPicker(variantSeed)
    const sortedAlbums = sortFromLightestToDarkestCover(albumsBySlot.albums ?? [])
    const albumCount = sortedAlbums.length
    if (!isAlbumCount(albumCount)) throw new Error(`Escolha de ${MIN_ALBUMS} a ${MAX_ALBUMS} discos.`)

    const paletteHex = HEX_COLOR_PATTERN.test(settings.colorHex ?? "") ? settings.colorHex! : DEFAULT_PALETTE_HEX
    const colorName = settings.colorName?.trim() || paletteHex
    const coverHeadline = settings.theme?.trim() || copy.coverHeadline
    const ctaHeadline = settings.callToAction?.trim() || pick(copy.ctaHeadline)
    const sharedLook: Partial<StudioSlide> = {
      customBackgroundHex: paletteHex,
      showKicker: false,
      brandMarkStyle: "logo",
      logoPosition: "top",
      logoAlignment: "left",
    }

    const slides: StudioSlide[] = [
      createEmptySlide("cover", {
        ...sharedLook,
        headline: coverHeadline,
        body: copy.coverBody(copy.albumCountWords[albumCount], colorName),
        albumIds: pickCoverFanAlbums(sortedAlbums).map((album) => album.id),
      }),
      ...sortedAlbums.map((album) => createEmptySlide("album", { ...sharedLook, albumIds: [album.id] })),
      createEmptySlide("cta", { ...sharedLook, headline: ctaHeadline, body: copy.ctaBody }),
    ]

    const caption = [
      pick(copy.captionOpening)(colorName),
      editorPlaceholder(language, COPY.pt.captionWhy, COPY.en.captionWhy),
      sortedAlbums.map((album) => `→ ${describeAlbumLine(album)}`).join("\n"),
      ctaHeadline,
      buildHashtags(sortedAlbums, language),
    ].join("\n\n")

    const capitalizedColorName = colorName.charAt(0).toUpperCase() + colorName.slice(1)
    return { title: `Color Me Discows: ${capitalizedColorName}`, slides, caption }
  },
}
