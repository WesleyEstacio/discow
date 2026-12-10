import sharp from "sharp"

const DOMINANT_SAMPLE_SIZE = 64
const STANDOUT_SAMPLE_SIZE = 160

// A pixel only counts when it has real color: grays, near-black and
// washed-out pixels are the cover's background, not its highlight.
const MIN_STANDOUT_SATURATION = 0.3
const MIN_STANDOUT_BRIGHTNESS = 0.25
const HUE_BUCKET_DEGREES = 15
// Even a small detail counts (a hair clip, a halo), just not a few stray pixels.
const MIN_STANDOUT_SHARE_OF_COVER = 0.002
// Skin is orange-ish and moderately saturated: on covers with people it would
// win almost every time, so it is only used when the cover has nothing else.
const SKIN_HUE_START_DEGREES = 350
const SKIN_HUE_END_DEGREES = 50
const MAX_SKIN_SATURATION = 0.75

export type CoverColors = {
  dominantColorHex: string | null
  vibrantColorHex: string | null
}

function toHexChannel(channel: number): string {
  return Math.round(channel).toString(16).padStart(2, "0")
}

function toHexColor(red: number, green: number, blue: number): string {
  return `#${toHexChannel(red)}${toHexChannel(green)}${toHexChannel(blue)}`
}

function hueInDegrees(red: number, green: number, blue: number, maxChannel: number, channelRange: number): number {
  if (channelRange === 0) return 0
  const hueSector =
    maxChannel === red
      ? ((green - blue) / channelRange + 6) % 6
      : maxChannel === green
        ? (blue - red) / channelRange + 2
        : (red - green) / channelRange + 4
  return hueSector * 60
}

function midToneHexFromHue(hue: number, saturation: number): string {
  const lightness = 0.5
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const channelAt = (offset: number) => {
    const hueStep = (offset + hue / 30) % 12
    return (lightness - (chroma / 2) * Math.max(-1, Math.min(hueStep - 3, 9 - hueStep, 1))) * 255
  }
  return toHexColor(channelAt(0), channelAt(8), channelAt(4))
}

type HueBucket = { pixelCount: number; vividnessSum: number; saturationSum: number; hues: number[] }

// Looks for the most eye-catching color of the cover, even if it is only a
// small detail: the hue whose pixels are the most saturated and bright wins,
// with its size counting only a little.
function pickStandoutColor(pixels: Buffer, channelCount: number, { skipSkin }: { skipSkin: boolean }): string | null {
  const totalPixelCount = pixels.length / channelCount
  const bucketsByHue = new Map<number, HueBucket>()

  for (let pixelStart = 0; pixelStart < pixels.length; pixelStart += channelCount) {
    const red = pixels[pixelStart]!
    const green = pixels[pixelStart + 1]!
    const blue = pixels[pixelStart + 2]!
    const maxChannel = Math.max(red, green, blue)
    const channelRange = maxChannel - Math.min(red, green, blue)
    const brightness = maxChannel / 255
    const saturation = maxChannel === 0 ? 0 : channelRange / maxChannel
    if (saturation < MIN_STANDOUT_SATURATION || brightness < MIN_STANDOUT_BRIGHTNESS) continue

    const hue = hueInDegrees(red, green, blue, maxChannel, channelRange)
    const looksLikeSkin = (hue >= SKIN_HUE_START_DEGREES || hue <= SKIN_HUE_END_DEGREES) && saturation < MAX_SKIN_SATURATION
    if (skipSkin && looksLikeSkin) continue

    const hueBucketIndex = Math.floor(hue / HUE_BUCKET_DEGREES)
    const bucket = bucketsByHue.get(hueBucketIndex) ?? { pixelCount: 0, vividnessSum: 0, saturationSum: 0, hues: [] }
    bucket.pixelCount += 1
    bucket.vividnessSum += saturation * brightness
    bucket.saturationSum += saturation
    bucket.hues.push(hue)
    bucketsByHue.set(hueBucketIndex, bucket)
  }

  const visibleBuckets = [...bucketsByHue.values()].filter(
    (bucket) => bucket.pixelCount / totalPixelCount >= MIN_STANDOUT_SHARE_OF_COVER
  )
  if (visibleBuckets.length === 0) return null

  const bucketScore = (bucket: HueBucket) =>
    (bucket.vividnessSum / bucket.pixelCount) ** 4 * (bucket.pixelCount / totalPixelCount) ** 0.2
  const standoutBucket = visibleBuckets.reduce((strongest, bucket) => (bucketScore(bucket) > bucketScore(strongest) ? bucket : strongest))
  const sortedHues = standoutBucket.hues.toSorted((firstHue, secondHue) => firstHue - secondHue)
  const medianHue = sortedHues[Math.floor(sortedHues.length / 2)]!
  return midToneHexFromHue(medianHue, standoutBucket.saturationSum / standoutBucket.pixelCount)
}

// Kept free of "server-only" and path aliases so the backfill script in
// scripts/ can run it straight from Node.
export async function readCoverColors(coverBytes: Buffer): Promise<CoverColors> {
  const [{ dominant }, { data: standoutSamplePixels, info }] = await Promise.all([
    sharp(coverBytes).resize(DOMINANT_SAMPLE_SIZE, DOMINANT_SAMPLE_SIZE, { fit: "inside" }).stats(),
    sharp(coverBytes)
      .resize(STANDOUT_SAMPLE_SIZE, STANDOUT_SAMPLE_SIZE, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
  ])
  return {
    dominantColorHex: toHexColor(dominant.r, dominant.g, dominant.b),
    vibrantColorHex:
      pickStandoutColor(standoutSamplePixels, info.channels, { skipSkin: true }) ??
      pickStandoutColor(standoutSamplePixels, info.channels, { skipSkin: false }),
  }
}
