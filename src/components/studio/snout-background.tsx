import { snoutShapeOnSolidBackground, SNOUT_VIEWBOX } from "@/components/brand/discows-snout"
import { SLIDE_HEIGHT, SLIDE_WIDTH } from "@/lib/studio/slides"

const PATTERN_SNOUT_WIDTH = 92
const PATTERN_SNOUT_SCALE = PATTERN_SNOUT_WIDTH / SNOUT_VIEWBOX.width
const PATTERN_SPACING = 1.75
const PATTERN_STEP_X = PATTERN_SNOUT_WIDTH * PATTERN_SPACING
const PATTERN_STEP_Y = SNOUT_VIEWBOX.height * PATTERN_SNOUT_SCALE * PATTERN_SPACING
// The brand guide lets pattern snouts turn up to 10°, always at the same scale.
const PATTERN_TILTS_DEGREES = [-10, 0, 10] as const

type SnoutPlacement = { key: string; x: number; y: number; tiltDegrees: number }

function arrangePatternSnouts(): SnoutPlacement[] {
  const rowCount = Math.ceil(SLIDE_HEIGHT / PATTERN_STEP_Y) + 1
  const columnCount = Math.ceil(SLIDE_WIDTH / PATTERN_STEP_X) + 1
  return Array.from({ length: rowCount }, (_, row) =>
    Array.from({ length: columnCount + 1 }, (_, column) => {
      const staggerX = row % 2 === 0 ? 0 : PATTERN_STEP_X / 2
      return {
        key: `${row}-${column}`,
        x: (column - 1) * PATTERN_STEP_X + staggerX,
        y: row * PATTERN_STEP_Y - PATTERN_STEP_Y / 2,
        tiltDegrees: PATTERN_TILTS_DEGREES[(row * 2 + column) % PATTERN_TILTS_DEGREES.length]!,
      }
    })
  ).flat()
}

const PATTERN_SNOUTS = arrangePatternSnouts()

type SnoutBackgroundProps = {
  snoutColor: string
  nostrilColor: string
}

function snoutTransform({ x, y, tiltDegrees, scale }: { x: number; y: number; tiltDegrees: number; scale: number }): string {
  const centerX = SNOUT_VIEWBOX.width / 2
  const centerY = SNOUT_VIEWBOX.height / 2
  return `translate(${x} ${y}) scale(${scale}) rotate(${tiltDegrees} ${centerX} ${centerY})`
}

export function SnoutPatternBackground({ snoutColor, nostrilColor }: SnoutBackgroundProps) {
  return (
    <svg width={SLIDE_WIDTH} height={SLIDE_HEIGHT} viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`} aria-hidden="true">
      {PATTERN_SNOUTS.map((placement) =>
        snoutShapeOnSolidBackground({
          key: placement.key,
          transform: snoutTransform({ ...placement, scale: PATTERN_SNOUT_SCALE }),
          snoutColor,
          backgroundColor: nostrilColor,
        })
      )}
    </svg>
  )
}

const GIANT_SNOUT_WIDTH = 756
const GIANT_SNOUT_POSITION = { x: 560, y: -250, tiltDegrees: -12 }

export function GiantSnoutBackground({ snoutColor, nostrilColor }: SnoutBackgroundProps) {
  return (
    <svg width={SLIDE_WIDTH} height={SLIDE_HEIGHT} viewBox={`0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}`} aria-hidden="true">
      {snoutShapeOnSolidBackground({
        key: "giant-snout",
        transform: snoutTransform({ ...GIANT_SNOUT_POSITION, scale: GIANT_SNOUT_WIDTH / SNOUT_VIEWBOX.width }),
        snoutColor,
        backgroundColor: nostrilColor,
      })}
    </svg>
  )
}
