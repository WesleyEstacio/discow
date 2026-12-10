import sharp from "sharp"

const DOMINANT_SAMPLE_SIZE = 64
const VIBRANT_SAMPLE_SIZE = 48

// A pixel only counts as "vivid" when it has real color: grays, near-black
// and washed-out pixels are the cover's background, not its color.
const MIN_VIBRANT_SATURATION = 0.35
const MIN_VIBRANT_BRIGHTNESS = 0.25
const HUE_BUCKET_DEGREES = 20
// A color needs to cover a visible part of the cover, not a few stray pixels.
const MIN_VIBRANT_SHARE_OF_COVER = 0.03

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
      ? ((green - blue) / channelRange) % 6
      : maxChannel === green
        ? (blue - red) / channelRange + 2
        : (red - green) / channelRange + 4
  return (hueSector * 60 + 360) % 360
}

type HueBucket = { pixelCount: number; saturationSum: number; redSum: number; greenSum: number; blueSum: number }

// Groups the vivid pixels by hue and returns the average color of the hue
// that is both common and saturated (e.g. the blue figure on a black cover),
// leaning towards its most saturated pixels so the color stays punchy.
function pickVibrantColor(pixels: Buffer, channelCount: number): string | null {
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
    if (saturation < MIN_VIBRANT_SATURATION || brightness < MIN_VIBRANT_BRIGHTNESS) continue

    const hueBucketIndex = Math.floor(hueInDegrees(red, green, blue, maxChannel, channelRange) / HUE_BUCKET_DEGREES)
    const bucket = bucketsByHue.get(hueBucketIndex) ?? { pixelCount: 0, saturationSum: 0, redSum: 0, greenSum: 0, blueSum: 0 }
    bucket.pixelCount += 1
    bucket.saturationSum += saturation
    bucket.redSum += red * saturation
    bucket.greenSum += green * saturation
    bucket.blueSum += blue * saturation
    bucketsByHue.set(hueBucketIndex, bucket)
  }

  const visibleBuckets = [...bucketsByHue.values()].filter(
    (bucket) => bucket.pixelCount / totalPixelCount >= MIN_VIBRANT_SHARE_OF_COVER
  )
  if (visibleBuckets.length === 0) return null

  const bucketScore = (bucket: HueBucket) => bucket.saturationSum
  const strongestBucket = visibleBuckets.reduce((strongest, bucket) => (bucketScore(bucket) > bucketScore(strongest) ? bucket : strongest))
  return toHexColor(
    strongestBucket.redSum / strongestBucket.saturationSum,
    strongestBucket.greenSum / strongestBucket.saturationSum,
    strongestBucket.blueSum / strongestBucket.saturationSum
  )
}

// Kept free of "server-only" and path aliases so the one-off backfill script
// in scripts/ can run it straight from Node.
export async function readCoverColors(coverBytes: Buffer): Promise<CoverColors> {
  const [{ dominant }, { data: vibrantSamplePixels, info }] = await Promise.all([
    sharp(coverBytes).resize(DOMINANT_SAMPLE_SIZE, DOMINANT_SAMPLE_SIZE, { fit: "inside" }).stats(),
    sharp(coverBytes)
      .resize(VIBRANT_SAMPLE_SIZE, VIBRANT_SAMPLE_SIZE, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
  ])
  return {
    dominantColorHex: toHexColor(dominant.r, dominant.g, dominant.b),
    vibrantColorHex: pickVibrantColor(vibrantSamplePixels, info.channels),
  }
}

