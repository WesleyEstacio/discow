import { DISCOWS_BRAND_COLORS } from "@/components/brand/brand-colors"
import {
  hexToHsl,
  hexToRgba,
  hslToHex,
  mixHexColors,
  perceivedLuminance,
  SLIDE_WIDTH,
  type SlideColors,
} from "@/lib/studio/slides"

// "Panorama contínuo" paints one gradient across the whole carousel, so
// swiping feels like moving along a single image: from a pale tint of the
// theme color to an almost black shade of it, with the hue drifting warmer
// on the light end (orange becomes #FFF0D2 → #FF6B1A → #2A0A06).
type PanoramaRampStep = { hueShift: number; saturationScale: number; lightness: number | "theme" }

const PANORAMA_RAMP: PanoramaRampStep[] = [
  { hueShift: 19, saturationScale: 1, lightness: 0.91 },
  { hueShift: 18, saturationScale: 1, lightness: 0.77 },
  { hueShift: 15, saturationScale: 1, lightness: 0.64 },
  { hueShift: 10, saturationScale: 1, lightness: 0.59 },
  { hueShift: 0, saturationScale: 1, lightness: "theme" },
  { hueShift: -6, saturationScale: 0.82, lightness: 0.5 },
  { hueShift: -14, saturationScale: 0.82, lightness: 0.39 },
  { hueShift: -14, saturationScale: 0.75, lightness: 0.09 },
]

// Keeps the theme step between its lighter and darker neighbours, so the
// ramp always runs from light to dark.
const MIN_THEME_LIGHTNESS = 0.52
const MAX_THEME_LIGHTNESS = 0.58

const DARK_TEXT_MIN_LUMINANCE = 0.4

export function buildPanoramaStops(themeHex: string): string[] {
  const themeColor = hexToHsl(themeHex)
  return PANORAMA_RAMP.map((step) =>
    hslToHex({
      hue: (themeColor.hue + step.hueShift + 360) % 360,
      saturation: Math.min(1, themeColor.saturation * step.saturationScale),
      lightness:
        step.lightness === "theme"
          ? Math.min(MAX_THEME_LIGHTNESS, Math.max(MIN_THEME_LIGHTNESS, themeColor.lightness))
          : step.lightness,
    })
  )
}

function stopPosition(stopIndex: number, stopCount: number): number {
  return stopIndex / (stopCount - 1)
}

function panoramaColorAt(stops: string[], position: number): string {
  const scaledPosition = Math.min(1, Math.max(0, position)) * (stops.length - 1)
  const lowerStopIndex = Math.min(stops.length - 2, Math.floor(scaledPosition))
  return mixHexColors(stops[lowerStopIndex]!, stops[lowerStopIndex + 1]!, scaledPosition - lowerStopIndex)
}

type SlidePlace = { slideNumber: number; slideCount: number }

function slideStartPosition({ slideNumber, slideCount }: SlidePlace): number {
  return (slideNumber - 1) / slideCount
}

function slideEndPosition({ slideNumber, slideCount }: SlidePlace): number {
  return slideNumber / slideCount
}

// The slice of the carousel-wide gradient that falls on this slide.
export function panoramaSlideGradient(themeHex: string, slidePlace: SlidePlace): string {
  const stops = buildPanoramaStops(themeHex)
  const startPosition = slideStartPosition(slidePlace)
  const endPosition = slideEndPosition(slidePlace)
  const toSlidePercent = (position: number) => `${(((position - startPosition) / (endPosition - startPosition)) * 100).toFixed(2)}%`
  const innerStops = stops.flatMap((stop, stopIndex) => {
    const position = stopPosition(stopIndex, stops.length)
    return position > startPosition && position < endPosition ? [`${stop} ${toSlidePercent(position)}`] : []
  })
  return `linear-gradient(90deg, ${[
    `${panoramaColorAt(stops, startPosition)} 0%`,
    ...innerStops,
    `${panoramaColorAt(stops, endPosition)} 100%`,
  ].join(", ")})`
}

export function panoramaSlideColors(themeHex: string, slidePlace: SlidePlace): SlideColors {
  const middleColor = panoramaColorAt(
    buildPanoramaStops(themeHex),
    (slideStartPosition(slidePlace) + slideEndPosition(slidePlace)) / 2
  )
  const text = perceivedLuminance(middleColor) > DARK_TEXT_MIN_LUMINANCE ? DISCOWS_BRAND_COLORS.ink : DISCOWS_BRAND_COLORS.cream
  return { background: middleColor, text, mutedText: hexToRgba(text, 0.72), accent: text }
}

// The vinyl of the "Vinil com focinho" final slide. The wave of the panorama
// ends inside it, so both read these measures.
export const PANORAMA_VINYL = { centerX: 760, centerY: 540, radius: 380 }

const WAVE_CENTER_Y = 600
const WAVE_AMPLITUDE = 90
const WAVE_POINT_SPACING = 10
// Starts on the right edge of the cover and ends under the vinyl's grooves.
const WAVE_START_X = SLIDE_WIDTH - 120
const WAVE_END_INSIDE_VINYL = 40

function waveHeightAt(panoramaX: number): number {
  return WAVE_CENTER_Y + Math.sin(panoramaX / 300) * WAVE_AMPLITUDE + Math.sin(panoramaX / 73) * WAVE_AMPLITUDE * 0.22
}

// SVG path of the part of the wave that crosses this slide, in slide coordinates.
export function panoramaWavePath({ slideNumber, slideCount }: SlidePlace): string | null {
  const slideOffsetX = (slideNumber - 1) * SLIDE_WIDTH
  const waveEndX = (slideCount - 1) * SLIDE_WIDTH + PANORAMA_VINYL.centerX - PANORAMA_VINYL.radius + WAVE_END_INSIDE_VINYL
  const firstX = Math.max(WAVE_START_X, slideOffsetX - WAVE_POINT_SPACING)
  const lastX = Math.min(waveEndX, slideOffsetX + SLIDE_WIDTH + WAVE_POINT_SPACING)
  if (slideCount < 2 || firstX >= lastX) return null

  const points: string[] = []
  for (let panoramaX = firstX; panoramaX < lastX; panoramaX += WAVE_POINT_SPACING) {
    points.push(`${panoramaX - slideOffsetX},${waveHeightAt(panoramaX).toFixed(1)}`)
  }
  points.push(`${lastX - slideOffsetX},${waveHeightAt(lastX).toFixed(1)}`)
  return `M${points.join(" L")}`
}
