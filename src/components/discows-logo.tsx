import { DISCOWS_BRAND_COLORS } from "@/components/brand/brand-colors"
import { DiscowsAppIcon } from "@/components/brand/discows-symbol"
import { DiscowsWordmark } from "@/components/brand/discows-wordmark"

type DiscowsLogoProps = {
  iconSize: number
  wordmarkHeight: number
  className?: string
}

export function DiscowsLogo({ iconSize, wordmarkHeight, className = "" }: DiscowsLogoProps) {
  return (
    <span className={`flex items-center gap-2 select-none ${className}`}>
      <DiscowsAppIcon size={iconSize} isDecorative />
      <DiscowsWordmark height={wordmarkHeight} inkColor="currentColor" accentColor={DISCOWS_BRAND_COLORS.orange} />
    </span>
  )
}
