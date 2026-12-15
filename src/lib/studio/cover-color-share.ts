import sharp from "sharp"

const SAMPLE_SIZE = 96
const HUE_BUCKET_DEGREES = 10
// A pixel only counts when it has real color: grays, near-black and
// washed-out pixels belong to no palette.
const MIN_SATURATION = 0.3
const MIN_BRIGHTNESS = 0.2
// How far a hue can drift and still belong to the same palette: amber,
// orange and rust are one "orange" post.
const SAME_PALETTE_HUE_TOLERANCE_DEGREES = 24

export type CoverMainColor = {
  hue: number
  hex: string
  shareOfCover: number
}

type ColoredPixel = { hue: number; saturation: number }

async function readColoredPixels(coverBytes: Buffer): Promise<{ coloredPixels: ColoredPixel[]; totalPixelCount: number }> {
  const { data: pixels, info } = await sharp(coverBytes)
    .resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const coloredPixels: ColoredPixel[] = []
  for (let pixelStart = 0; pixelStart < pixels.length; pixelStart += info.channels) {
    const red = pixels[pixelStart]!
    const green = pixels[pixelStart + 1]!
    const blue = pixels[pixelStart + 2]!
    const maxChannel = Math.max(red, green, blue)
    const channelRange = maxChannel - Math.min(red, green, blue)
    const saturation = maxChannel === 0 ? 0 : channelRange / maxChannel
    if (saturation < MIN_SATURATION || maxChannel / 255 < MIN_BRIGHTNESS) continue

    const hueSector =
      maxChannel === red
        ? ((green - blue) / channelRange + 6) % 6
        : maxChannel === green
          ? (blue - red) / channelRange + 2
          : (red - green) / channelRange + 4
    coloredPixels.push({ hue: hueSector * 60, saturation })
  }
  return { coloredPixels, totalPixelCount: pixels.length / info.channels }
}

export function hueGap(firstHue: number, secondHue: number): number {
  const gap = Math.abs(firstHue - secondHue) % 360
  return Math.min(gap, 360 - gap)
}

function midToneHex(hue: number, saturation: number): string {
  const lightness = 0.5
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const channelAt = (offset: number) => {
    const hueStep = (offset + hue / 30) % 12
    const channel = (lightness - (chroma / 2) * Math.max(-1, Math.min(hueStep - 3, 9 - hueStep, 1))) * 255
    return Math.round(channel).toString(16).padStart(2, "0")
  }
  return `#${channelAt(0)}${channelAt(8)}${channelAt(4)}`
}

// The color that covers the most of the cover, unlike the "vibrant" color,
// which can be a small detail. It decides the palette of a Color Me Discows post.
export async function readCoverMainColor(coverBytes: Buffer): Promise<CoverMainColor | null> {
  const { coloredPixels, totalPixelCount } = await readColoredPixels(coverBytes)
  if (coloredPixels.length === 0) return null

  const pixelCountByBucket = new Map<number, number>()
  for (const { hue } of coloredPixels) {
    const bucketIndex = Math.floor(hue / HUE_BUCKET_DEGREES)
    pixelCountByBucket.set(bucketIndex, (pixelCountByBucket.get(bucketIndex) ?? 0) + 1)
  }
  const [mainBucketIndex] = [...pixelCountByBucket.entries()].reduce((largest, bucket) => (bucket[1] > largest[1] ? bucket : largest))
  const mainHue = (mainBucketIndex + 0.5) * HUE_BUCKET_DEGREES
  const palettePixels = coloredPixels.filter((pixel) => hueGap(pixel.hue, mainHue) <= SAME_PALETTE_HUE_TOLERANCE_DEGREES)
  const averageSaturation = palettePixels.reduce((sum, pixel) => sum + pixel.saturation, 0) / palettePixels.length

  return {
    hue: mainHue,
    hex: midToneHex(mainHue, averageSaturation),
    shareOfCover: palettePixels.length / totalPixelCount,
  }
}

// How much of the cover belongs to the palette of the given hue (0 to 1).
export async function measureCoverPaletteShare(coverBytes: Buffer, paletteHue: number): Promise<number> {
  const { coloredPixels, totalPixelCount } = await readColoredPixels(coverBytes)
  const palettePixelCount = coloredPixels.filter((pixel) => hueGap(pixel.hue, paletteHue) <= SAME_PALETTE_HUE_TOLERANCE_DEGREES).length
  return palettePixelCount / totalPixelCount
}
