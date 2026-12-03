import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/seo"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The app is admin-only for now, so only the landing page is crawlable.
      disallow: [
        "/api/",
        "/login",
        "/studio",
        "/library",
        "/album/",
        "/discowver",
        "/profile",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
