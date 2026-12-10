import { createEmptySlide, MAX_ALBUMS_PER_COVER_SLIDE, MAX_SLIDES_PER_POST, type StudioSlide } from "@/lib/studio/slides"
import {
  buildHashtags,
  createVariantPicker,
  describeAlbumLine,
  editorPlaceholder,
  primaryArtistName,
} from "@/lib/studio/templates/template-helpers"
import {
  COMMON_SETTING_FIELDS,
  type StudioTemplate,
  type TemplateAlbum,
  type TemplateAlbumSlot,
} from "@/lib/studio/templates/types"

const COPY = {
  pt: {
    coverKicker: ["Se você gosta disto", "Próxima audição", "Do seu repeat para cá"],
    coverHeadline: "SE VOCÊ GOSTA DISTO, OUÇA AQUILO",
    coverBody: "Uma ponte entre a música que você já ama e os sons que você ainda não descobriu.",
    referenceKicker: ["Se você gosta de", "Você já ama", "Ponto de partida"],
    recommendationKicker: ["Experimente", "Ouça a seguir", "Próximo play"],
    connectionKicker: ["A conexão", "O fio que liga", "Por que funciona"],
    connectionHeadline: ["Por que combinam", "O que eles têm em comum", "Onde os dois se encontram"],
    ctaKicker: ["Sua vez", "Complete a lista", "E aí?"],
    ctaHeadline: "O QUE FICOU FALTANDO?",
    ctaBody: "Conta nos comentários e salve para ouvir depois.",
    captionOpening: "Algumas pontes entre discos que você conhece e outros que deveria conhecer:",
    captionPair: (referenceTitle: string, referenceArtist: string) => `Gosta de ${referenceTitle} (${referenceArtist})? Então ouça:`,
    captionConnection: "Escreva aqui o que liga esses discos",
    captionQuestion: "Já conhecia algum?",
  },
  en: {
    coverKicker: ["If you like this", "Next listen", "From your repeat to here"],
    coverHeadline: "IF YOU LIKE THIS, LISTEN TO THAT",
    coverBody: "A bridge between the music you already love and the sounds you haven't discovered yet.",
    referenceKicker: ["If you like", "You already love", "Starting point"],
    recommendationKicker: ["Try", "Play next", "Up next"],
    connectionKicker: ["The connection", "The common thread", "Why it works"],
    connectionHeadline: ["Why they fit", "What they share", "Where they meet"],
    ctaKicker: ["Your turn", "Finish the list", "So?"],
    ctaHeadline: "WHAT ARE WE MISSING?",
    ctaBody: "Tell us in the comments, and save it for later.",
    captionOpening: "A few bridges between records you know and records you should:",
    captionPair: (referenceTitle: string, referenceArtist: string) => `Like ${referenceTitle} (${referenceArtist})? Then play:`,
    captionConnection: "Write what connects these records",
    captionQuestion: "Did you know any of them?",
  },
} as const

const RECOMMENDATION_PAIRS = [
  { referenceSlotKey: "reference", recommendationsSlotKey: "recommendations", maxRecommendations: 3 },
  { referenceSlotKey: "reference2", recommendationsSlotKey: "recommendations2", maxRecommendations: 2 },
  { referenceSlotKey: "reference3", recommendationsSlotKey: "recommendations3", maxRecommendations: 2 },
  { referenceSlotKey: "reference4", recommendationsSlotKey: "recommendations4", maxRecommendations: 2 },
  { referenceSlotKey: "reference5", recommendationsSlotKey: "recommendations5", maxRecommendations: 2 },
  { referenceSlotKey: "reference6", recommendationsSlotKey: "recommendations6", maxRecommendations: 2 },
] as const

const COVER_AND_CTA_SLIDE_COUNT = 2

const PAIR_DISPLAY_SETTING_KEY = "pairDisplay"
const PAIR_DISPLAYS = ["separate-slides", "same-slide", "from-to"] as const
type PairDisplay = (typeof PAIR_DISPLAYS)[number]

const CONNECTION_SLIDES_SETTING_KEY = "connectionSlides"
const CONNECTION_SLIDES_OPTIONS = ["without", "with"] as const
type ConnectionSlidesOption = (typeof CONNECTION_SLIDES_OPTIONS)[number]

const FROM_TO_WORDS = { from: "From", to: "To" } as const

function readPairDisplay(settings: Record<string, string>): PairDisplay {
  const requestedDisplay = settings[PAIR_DISPLAY_SETTING_KEY]
  return PAIR_DISPLAYS.find((pairDisplay) => pairDisplay === requestedDisplay) ?? "from-to"
}

function readIncludesConnectionSlides(settings: Record<string, string>): boolean {
  const requestedOption = settings[CONNECTION_SLIDES_SETTING_KEY]
  const connectionSlidesOption: ConnectionSlidesOption =
    CONNECTION_SLIDES_OPTIONS.find((option) => option === requestedOption) ?? "without"
  return connectionSlidesOption === "with"
}

type CarouselShape = {
  pairDisplay: PairDisplay
  includesConnectionSlides: boolean
}

function slidesPerReference({ pairDisplay }: CarouselShape): number {
  return pairDisplay === "separate-slides" ? 1 : 0
}

function slidesPerRecommendation({ includesConnectionSlides }: CarouselShape): number {
  return includesConnectionSlides ? 2 : 1
}

type RecommendationPair = {
  referenceAlbum: TemplateAlbum
  recommendedAlbums: TemplateAlbum[]
}

function buildPairSlots(): TemplateAlbumSlot[] {
  return RECOMMENDATION_PAIRS.flatMap((pair, pairIndex) => {
    const isFirstPair = pairIndex === 0
    const minAlbums = isFirstPair ? 1 : 0
    const group = {
      key: `pair-${pairIndex + 1}`,
      label: `Par ${pairIndex + 1}`,
      description: isFirstPair
        ? "O disco que o ouvinte já gosta e o que ele deveria ouvir a seguir."
        : "Opcional: outro gosto e o que recomendar para ele.",
    }
    return [
      {
        key: pair.referenceSlotKey,
        label: "Se você gosta de…",
        description: "O álbum de referência.",
        minAlbums,
        maxAlbums: 1,
        group,
      },
      {
        key: pair.recommendationsSlotKey,
        label: "…experimente",
        description: `Até ${pair.maxRecommendations}. Cada um ganha um slide com as capas (e um de conexão, se ligado). O carrossel inteiro aceita até ${MAX_SLIDES_PER_POST} slides.`,
        minAlbums,
        maxAlbums: pair.maxRecommendations,
        group,
      },
    ]
  })
}

function countCarouselSlides(recommendationPairs: RecommendationPair[], carouselShape: CarouselShape): number {
  return recommendationPairs.reduce(
    (slideCount, pair) =>
      slideCount + slidesPerReference(carouselShape) + pair.recommendedAlbums.length * slidesPerRecommendation(carouselShape),
    COVER_AND_CTA_SLIDE_COUNT
  )
}

function readRecommendationPairs(albumsBySlot: Record<string, TemplateAlbum[]>, carouselShape: CarouselShape): RecommendationPair[] {
  const recommendationPairs = RECOMMENDATION_PAIRS.flatMap((pair, pairIndex) => {
    const referenceAlbum = albumsBySlot[pair.referenceSlotKey]?.[0]
    const recommendedAlbums = albumsBySlot[pair.recommendationsSlotKey] ?? []
    if (!referenceAlbum && recommendedAlbums.length === 0) return []
    if (!referenceAlbum || recommendedAlbums.length === 0) {
      throw new Error(`O par ${pairIndex + 1} precisa de um álbum de referência e de pelo menos uma recomendação.`)
    }
    return [{ referenceAlbum, recommendedAlbums }]
  })

  const slideCount = countCarouselSlides(recommendationPairs, carouselShape)
  if (slideCount > MAX_SLIDES_PER_POST) {
    const recommendationCost = slidesPerRecommendation(carouselShape) === 1 ? "1 slide" : "2 slides"
    const slideCostExplanation =
      carouselShape.pairDisplay === "separate-slides"
        ? `Cada par usa 1 slide e cada recomendação usa mais ${recommendationCost}`
        : `Cada recomendação usa ${recommendationCost}`
    throw new Error(
      `Com essas escolhas o carrossel teria ${slideCount} slides, e o limite é ${MAX_SLIDES_PER_POST}. ${slideCostExplanation}: remova algumas recomendações.`
    )
  }
  return recommendationPairs
}

type PairSlideText = {
  referenceKicker: string
  recommendationKicker: string
  connectionKicker: string
  connectionHeadline: string
}

function buildConnectionSlides(text: PairSlideText, carouselShape: CarouselShape): StudioSlide[] {
  if (!carouselShape.includesConnectionSlides) return []
  return [createEmptySlide("text", { kicker: text.connectionKicker, headline: text.connectionHeadline, body: "" })]
}

function buildSameSlidePairSlides(
  { referenceAlbum, recommendedAlbums }: RecommendationPair,
  text: PairSlideText,
  carouselShape: CarouselShape
): StudioSlide[] {
  return recommendedAlbums.flatMap((recommendedAlbum) => [
    createEmptySlide("album-pair", {
      kicker: text.referenceKicker,
      headline: text.recommendationKicker,
      albumIds: [referenceAlbum.id, recommendedAlbum.id],
    }),
    ...buildConnectionSlides(text, carouselShape),
  ])
}

function buildFromToPairSlides(
  { referenceAlbum, recommendedAlbums }: RecommendationPair,
  text: PairSlideText,
  carouselShape: CarouselShape
): StudioSlide[] {
  return recommendedAlbums.flatMap((recommendedAlbum) => [
    createEmptySlide("album-pair", {
      kicker: FROM_TO_WORDS.from,
      headline: FROM_TO_WORDS.to,
      composition: "from-to",
      albumIds: [referenceAlbum.id, recommendedAlbum.id],
    }),
    ...buildConnectionSlides(text, carouselShape),
  ])
}

function buildSeparatePairSlides(
  { referenceAlbum, recommendedAlbums }: RecommendationPair,
  text: PairSlideText,
  carouselShape: CarouselShape
): StudioSlide[] {
  return [
    createEmptySlide("album", {
      kicker: text.referenceKicker,
      albumIds: [referenceAlbum.id],
      body: referenceAlbum.editorialDescription,
    }),
    ...recommendedAlbums.flatMap((recommendedAlbum) => [
      createEmptySlide("album", {
        kicker: text.recommendationKicker,
        albumIds: [recommendedAlbum.id],
        body: recommendedAlbum.editorialDescription,
      }),
      ...buildConnectionSlides(text, carouselShape),
    ]),
  ]
}

function buildPairSlides(pair: RecommendationPair, text: PairSlideText, carouselShape: CarouselShape): StudioSlide[] {
  switch (carouselShape.pairDisplay) {
    case "separate-slides":
      return buildSeparatePairSlides(pair, text, carouselShape)
    case "same-slide":
      return buildSameSlidePairSlides(pair, text, carouselShape)
    case "from-to":
      return buildFromToPairSlides(pair, text, carouselShape)
  }
}

export const ifYouLikeThisTemplate: StudioTemplate = {
  key: "if-you-like-this",
  name: "Se Você Gosta Disto, Experimente Aquilo",
  tagline: "Recomendações a partir de um gosto que o ouvinte já tem.",
  objective: "Recomendar álbuns com base no gosto musical atual do ouvinte.",
  slideStructure: [
    "Capa com título marcante",
    "Para cada recomendação: From → To com as duas capas",
    "Conexão musical entre os discos (opcional)",
    "Chamada final para descoberta",
  ],
  isAvailable: true,
  defaultIdentityKey: "late-night",
  appendsSeriesNumberToTitle: true,
  albumSlots: buildPairSlots(),
  settingFields: [
    {
      key: PAIR_DISPLAY_SETTING_KEY,
      label: "Como mostrar cada par",
      appearsIn: "Slides dos pares",
      description:
        "From → To: cada capa ganha uma palavra gigante; o lado de cada uma pode ser invertido no slide. Juntos: as duas capas dividem o mesmo slide, em diagonal.",
      kind: "select",
      defaultValue: "from-to",
      options: [
        { value: "from-to", label: "From → To, com as palavras em destaque" },
        { value: "same-slide", label: "Referência e recomendação no mesmo slide" },
        { value: "separate-slides", label: "Um slide para cada álbum" },
      ],
    },
    {
      key: CONNECTION_SLIDES_SETTING_KEY,
      label: "Slides de conexão",
      appearsIn: "Depois de cada recomendação",
      description: "Um slide de texto para explicar o que liga os dois discos.",
      kind: "select",
      defaultValue: "without",
      options: [
        { value: "without", label: "Sem slides de conexão" },
        { value: "with", label: "Com um slide de conexão por recomendação" },
      ],
    },
    ...COMMON_SETTING_FIELDS,
  ],
  buildCarousel({ albumsBySlot, settings, language, variantSeed }) {
    const copy = COPY[language]
    const pick = createVariantPicker(variantSeed)
    const text = {
      coverKicker: pick(copy.coverKicker),
      referenceKicker: pick(copy.referenceKicker),
      recommendationKicker: pick(copy.recommendationKicker),
      connectionKicker: pick(copy.connectionKicker),
      connectionHeadline: pick(copy.connectionHeadline),
      ctaKicker: pick(copy.ctaKicker),
    }
    const carouselShape: CarouselShape = {
      pairDisplay: readPairDisplay(settings),
      includesConnectionSlides: readIncludesConnectionSlides(settings),
    }
    const recommendationPairs = readRecommendationPairs(albumsBySlot, carouselShape)
    const firstPair = recommendationPairs[0]
    if (!firstPair) throw new Error("Escolha o álbum de referência e pelo menos uma recomendação.")

    const coverHeadline = settings.theme?.trim() || copy.coverHeadline

    const coverAlbums =
      recommendationPairs.length === 1
        ? [firstPair.referenceAlbum, ...firstPair.recommendedAlbums]
        : recommendationPairs.map((pair) => pair.referenceAlbum)
    const coverAlbumIds = [...new Set(coverAlbums.map((album) => album.id))].slice(0, MAX_ALBUMS_PER_COVER_SLIDE)

    const slides: StudioSlide[] = [
      createEmptySlide("cover", {
        kicker: text.coverKicker,
        headline: coverHeadline,
        body: copy.coverBody,
        albumIds: coverAlbumIds,
      }),
      ...recommendationPairs.flatMap((pair) => buildPairSlides(pair, text, carouselShape)),
      createEmptySlide("cta", {
        kicker: text.ctaKicker,
        headline: settings.callToAction?.trim() || copy.ctaHeadline,
        body: copy.ctaBody,
      }),
    ]

    const pairCaptionBlocks = recommendationPairs.map(({ referenceAlbum, recommendedAlbums }) =>
      [
        copy.captionPair(referenceAlbum.title, primaryArtistName(referenceAlbum)),
        ...recommendedAlbums.map((album) => `→ ${describeAlbumLine(album)}`),
      ].join("\n")
    )
    const allAlbums = recommendationPairs.flatMap((pair) => [pair.referenceAlbum, ...pair.recommendedAlbums])

    const caption = [
      ...(recommendationPairs.length > 1 ? [copy.captionOpening] : []),
      ...pairCaptionBlocks,
      editorPlaceholder(language, COPY.pt.captionConnection, COPY.en.captionConnection),
      settings.callToAction?.trim() || copy.captionQuestion,
      buildHashtags(allAlbums, language),
    ].join("\n\n")

    return { title: coverHeadline, slides, caption }
  },
}
