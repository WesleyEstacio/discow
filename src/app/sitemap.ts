import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/seo"

// While the app is closed to the public, the landing page with the waitlist
// is the only page anyone outside the team can open.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ]
}
