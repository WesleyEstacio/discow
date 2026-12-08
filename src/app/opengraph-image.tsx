import { ImageResponse } from "next/og"
import { DISCOWS_BRAND_COLORS } from "@/components/brand/brand-colors"
import { DiscowsAppIcon } from "@/components/brand/discows-symbol"
import { DiscowsWordmark } from "@/components/brand/discows-wordmark"
import { SITE_DESCRIPTION } from "@/lib/seo"

export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Default share-preview image for every route that doesn't define its own
// (e.g. album pages generate one from the album cover instead).
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 40,
          background: DISCOWS_BRAND_COLORS.ink,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <DiscowsAppIcon size={150} />
          <DiscowsWordmark height={110} inkColor={DISCOWS_BRAND_COLORS.cream} accentColor={DISCOWS_BRAND_COLORS.orange} />
        </div>
        <div style={{ fontSize: 32, color: "#B8AE9C", maxWidth: 860, textAlign: "center" }}>
          {SITE_DESCRIPTION}
        </div>
      </div>
    ),
    size
  )
}
