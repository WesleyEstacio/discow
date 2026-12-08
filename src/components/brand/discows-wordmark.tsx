const WORDMARK_VIEWBOX = { x: -2, y: -128, width: 538.91, height: 130 }
const WORDMARK_STROKE_WIDTH = 20

const WORDMARK_LETTER_STROKES = [
  "M10 -42A32 32 0 1 1 74 -42A32 32 0 1 1 10 -42Z",
  "M74 -116V-10",
  "M102.4 -74V-10",
  "M178.8 -74H146.8A16 16 0 0 0 146.8 -42H162.8A16 16 0 0 1 162.8 -10H130.8",
  "M263.71 -62.57A32 32 0 1 0 263.71 -21.43",
  "M292.11 -42A32 32 0 1 1 356.11 -42A32 32 0 1 1 292.11 -42Z",
  "M384.51 -74V-26A16 16 0 0 0 416.51 -26V-42M416.51 -26A16 16 0 0 0 448.51 -26V-74",
  "M524.91 -74H492.91A16 16 0 0 0 492.91 -42H508.91A16 16 0 0 1 508.91 -10H476.91",
]

const WORDMARK_I_DOT = { cx: 102.4, cy: -103, r: 12.4 }

type DiscowsWordmarkProps = {
  height: number
  inkColor: string
  accentColor: string
}

export function DiscowsWordmark({ height, inkColor, accentColor }: DiscowsWordmarkProps) {
  const width = Math.round((height * WORDMARK_VIEWBOX.width) / WORDMARK_VIEWBOX.height)
  const viewBox = `${WORDMARK_VIEWBOX.x} ${WORDMARK_VIEWBOX.y} ${WORDMARK_VIEWBOX.width} ${WORDMARK_VIEWBOX.height}`

  return (
    <svg width={width} height={height} viewBox={viewBox} role="img" aria-label="Discows">
      <g
        fill="none"
        stroke={inkColor}
        strokeWidth={WORDMARK_STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {WORDMARK_LETTER_STROKES.map((letterStroke) => (
          <path key={letterStroke} d={letterStroke} />
        ))}
      </g>
      <circle cx={WORDMARK_I_DOT.cx} cy={WORDMARK_I_DOT.cy} r={WORDMARK_I_DOT.r} fill={accentColor} />
    </svg>
  )
}
