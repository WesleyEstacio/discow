"use client"

import { Disc3Icon } from "lucide-react"
import { buildCoverArtArchiveUrl } from "@/lib/nine-albums/nine-albums-options"
import { cn } from "@/lib/utils"

type CoverArtThumbnailProps = {
  releaseGroupId: string
  size: 250 | 500
  className?: string
}

// Cover Art Archive has no cover for some albums: the image then hides
// itself and the disc icon underneath shows through.
export function CoverArtThumbnail({ releaseGroupId, size, className }: CoverArtThumbnailProps) {
  return (
    <div className={cn("relative flex aspect-square items-center justify-center overflow-hidden bg-muted", className)}>
      <Disc3Icon className="size-1/3 text-muted-foreground" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- Cover Art Archive redirects to archive.org mirrors, so next/image can't allowlist the host */}
      <img
        src={buildCoverArtArchiveUrl(releaseGroupId, size)}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full object-cover"
        onError={(event) => {
          event.currentTarget.hidden = true
        }}
      />
    </div>
  )
}
