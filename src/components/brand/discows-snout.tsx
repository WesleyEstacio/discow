const SNOUT_VIEWBOX = { width: 105, height: 84 }
const SNOUT_MASK_ID = "discows-snout-mask"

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
          <rect width={SNOUT_VIEWBOX.width} height={SNOUT_VIEWBOX.height} rx={42} fill="#fff" />
          <ellipse cx={33.6} cy={46} rx={6.4} ry={10} transform="rotate(-20 33.6 46)" fill="#000" />
          <ellipse cx={71.4} cy={46} rx={6.4} ry={10} transform="rotate(20 71.4 46)" fill="#000" />
        </mask>
      </defs>
      <rect width={SNOUT_VIEWBOX.width} height={SNOUT_VIEWBOX.height} fill={color} mask={`url(#${SNOUT_MASK_ID})`} />
    </svg>
  )
}
