import { DISCOWS_BRAND_COLORS } from "@/components/brand/brand-colors"

const COW_VIEWBOX = { x: 40, y: 26, width: 120, height: 126 }
const COW_MASK_ID = "discows-cow-mask"
const COW_HEADPHONES_MASK_ID = "discows-cow-headphones-mask"

const LEFT_HORN = "M80 66 C62 62 52 50 52 32 C62 44 72 48 90 54 Z"
const RIGHT_HORN = "M120 66 C138 62 148 50 148 32 C138 44 128 48 110 54 Z"
const HEADPHONES_BAND = "M54 102 A46 46 0 0 1 146 102"

const VISIBLE = "#fff"
const CUT_OUT = "#000"

// Plain functions returning SVG elements (not components): next/og (Satori)
// only understands native SVG elements inside an <svg>.
function headphoneCups(keyPrefix: string) {
  return [
    <rect key={`${keyPrefix}-left-cup`} x={45} y={88} width={20} height={38} rx={10} fill={VISIBLE} stroke={CUT_OUT} strokeWidth={4} />,
    <rect key={`${keyPrefix}-right-cup`} x={135} y={88} width={20} height={38} rx={10} fill={VISIBLE} stroke={CUT_OUT} strokeWidth={4} />,
  ]
}

function cowMaskDefinitions() {
  return (
    <defs key="masks">
      <mask id={COW_MASK_ID} maskUnits="userSpaceOnUse" x={0} y={0} width={200} height={200}>
        <rect x={68} y={60} width={64} height={62} rx={26} fill={VISIBLE} />
        <path d={LEFT_HORN} fill={VISIBLE} stroke={CUT_OUT} strokeWidth={5} strokeLinejoin="round" />
        <path d={RIGHT_HORN} fill={VISIBLE} stroke={CUT_OUT} strokeWidth={5} strokeLinejoin="round" />
        <path d={LEFT_HORN} fill={VISIBLE} />
        <path d={RIGHT_HORN} fill={VISIBLE} />
        <path d={HEADPHONES_BAND} fill="none" stroke={CUT_OUT} strokeWidth={15} />
        <path d={HEADPHONES_BAND} fill="none" stroke={VISIBLE} strokeWidth={8} strokeLinecap="round" />
        {headphoneCups("cow")}
        <rect x={58} y={108} width={84} height={40} rx={20} fill={VISIBLE} stroke={CUT_OUT} strokeWidth={5} />
        <ellipse cx={82} cy={128} rx={6} ry={9} transform="rotate(-22 82 128)" fill={CUT_OUT} />
        <ellipse cx={118} cy={128} rx={6} ry={9} transform="rotate(22 118 128)" fill={CUT_OUT} />
      </mask>
      <mask id={COW_HEADPHONES_MASK_ID} maskUnits="userSpaceOnUse" x={0} y={0} width={200} height={200}>
        <path d={HEADPHONES_BAND} fill="none" stroke={VISIBLE} strokeWidth={8} strokeLinecap="round" />
        {headphoneCups("headphones")}
        <rect x={58} y={108} width={84} height={40} rx={20} fill={CUT_OUT} stroke={CUT_OUT} strokeWidth={5} />
      </mask>
    </defs>
  )
}

type CowColors = {
  inkColor: string
  headphonesColor?: string
}

function cowLayers({ inkColor, headphonesColor }: CowColors) {
  const layers = [
    cowMaskDefinitions(),
    <rect key="cow" width={200} height={200} fill={inkColor} mask={`url(#${COW_MASK_ID})`} />,
  ]
  if (headphonesColor) {
    layers.push(
      <rect key="headphones" width={200} height={200} fill={headphonesColor} mask={`url(#${COW_HEADPHONES_MASK_ID})`} />
    )
  }
  return layers
}

type DiscowsSymbolProps = CowColors & {
  height: number
}

export function DiscowsSymbol({ height, inkColor, headphonesColor }: DiscowsSymbolProps) {
  const width = Math.round((height * COW_VIEWBOX.width) / COW_VIEWBOX.height)
  const viewBox = `${COW_VIEWBOX.x} ${COW_VIEWBOX.y} ${COW_VIEWBOX.width} ${COW_VIEWBOX.height}`

  return (
    <svg width={width} height={height} viewBox={viewBox} role="img" aria-label="Discows">
      {cowLayers({ inkColor, headphonesColor })}
    </svg>
  )
}

type DiscowsAppIconProps = {
  size: number
  isDecorative?: boolean
  className?: string
}

export function DiscowsAppIcon({ size, isDecorative = false, className }: DiscowsAppIconProps) {
  const accessibilityProps = isDecorative
    ? { "aria-hidden": true }
    : { role: "img", "aria-label": "Discows" }

  return (
    <svg width={size} height={size} viewBox="0 0 200 200" className={className} {...accessibilityProps}>
      <rect width={200} height={200} rx={46} fill={DISCOWS_BRAND_COLORS.orange} />
      <g transform="translate(100 102) scale(1.22) translate(-100 -89)">
        {cowLayers({ inkColor: DISCOWS_BRAND_COLORS.ink })}
      </g>
    </svg>
  )
}

export function DiscowsInstagramBadge({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="Discows">
      <circle cx={100} cy={100} r={100} fill={DISCOWS_BRAND_COLORS.cream} />
      <g transform="translate(0 13)">
        {cowLayers({ inkColor: DISCOWS_BRAND_COLORS.ink, headphonesColor: DISCOWS_BRAND_COLORS.orange })}
      </g>
    </svg>
  )
}
