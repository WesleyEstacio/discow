import type { ReactElement } from "react"

export const SNOUT_VIEWBOX = { width: 105, height: 84 }
const SNOUT_MASK_ID = "discows-snout-mask"
const SNOUT_CORNER_RADIUS = 42
const NOSTRILS = [
  { centerX: 33.6, tiltDegrees: -20 },
  { centerX: 71.4, tiltDegrees: 20 },
] as const
const NOSTRIL_CENTER_Y = 46
const NOSTRIL_RADIUS_X = 6.4
const NOSTRIL_RADIUS_Y = 10

function nostrilEllipses(fill: string): ReactElement[] {
  return NOSTRILS.map((nostril) => (
    <ellipse
      key={nostril.centerX}
      cx={nostril.centerX}
      cy={NOSTRIL_CENTER_Y}
      rx={NOSTRIL_RADIUS_X}
      ry={NOSTRIL_RADIUS_Y}
      transform={`rotate(${nostril.tiltDegrees} ${nostril.centerX} ${NOSTRIL_CENTER_Y})`}
      fill={fill}
    />
  ))
}

// A plain function, not a component: next/og (Satori) drops nested React
// components inside an <svg>. The nostrils are painted with the color behind
// the snout, so many snouts can share one <svg> without masks or ids.
export function snoutShapeOnSolidBackground({
  key,
  transform,
  snoutColor,
  backgroundColor,
}: {
  key: string
  transform: string
  snoutColor: string
  backgroundColor: string
}): ReactElement {
  return (
    <g key={key} transform={transform}>
      <rect width={SNOUT_VIEWBOX.width} height={SNOUT_VIEWBOX.height} rx={SNOUT_CORNER_RADIUS} fill={snoutColor} />
      {nostrilEllipses(backgroundColor)}
    </g>
  )
}

type DiscowsSnoutProps = {
  height: number
  color: string
}

// Only native SVG elements: next/og (Satori) drops nested React components inside an <svg>.
export function DiscowsSnout({ height, color }: DiscowsSnoutProps) {
  const width = Math.round((height * SNOUT_VIEWBOX.width) / SNOUT_VIEWBOX.height)

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${SNOUT_VIEWBOX.width} ${SNOUT_VIEWBOX.height}`}
      role="img"
      aria-label="Discows"
    >
      <defs>
        <mask id={SNOUT_MASK_ID} maskUnits="userSpaceOnUse" x={0} y={0} width={SNOUT_VIEWBOX.width} height={SNOUT_VIEWBOX.height}>
          <rect width={SNOUT_VIEWBOX.width} height={SNOUT_VIEWBOX.height} rx={SNOUT_CORNER_RADIUS} fill="#fff" />
          {nostrilEllipses("#000")}
        </mask>
      </defs>
      <rect width={SNOUT_VIEWBOX.width} height={SNOUT_VIEWBOX.height} fill={color} mask={`url(#${SNOUT_MASK_ID})`} />
    </svg>
  )
}
