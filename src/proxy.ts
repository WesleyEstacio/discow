import { NextResponse } from "next/server"
import { auth } from "@/auth"

// While the app is closed to the public, only the landing page (with the
// waitlist) and the team login stay open. Everything else - the app pages,
// the Studio and the app APIs - is admin-only. New routes are private by
// default, so nothing leaks just because someone forgot to protect it.
const PUBLIC_PATHS = new Set(["/", "/login", "/opengraph-image", "/api/share/nine-albums"])
const PUBLIC_PATH_PREFIXES = ["/api/auth/"]

function isPublicPath(pathname: string): boolean {
  return (
    PUBLIC_PATHS.has(pathname) ||
    PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  )
}

export const proxy = auth((request) => {
  const { pathname } = request.nextUrl

  if (isPublicPath(pathname)) return
  if (request.auth?.user?.role === "admin") return

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  return NextResponse.redirect(new URL("/", request.nextUrl.origin))
})

export const config = {
  matcher: [
    // Skips Next's own assets and static files from public/ (anything with a
    // file extension, like /logo.png or the landing album covers).
    "/((?!_next/static|_next/image|.*\\.[a-zA-Z0-9]+$).*)",
  ],
}
