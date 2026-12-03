import type { Metadata } from "next"
import { Plus_Jakarta_Sans } from "next/font/google"
import { LandingHeader } from "@/components/landing/header"
import { CoverFlow } from "@/components/landing/cover-flow"
import { LandingFooter } from "@/components/landing/footer"
import { LANDING_ALBUMS } from "@/components/landing/albums"
import { NineAlbumsBuilder } from "@/components/landing/nine-albums/nine-albums-builder"
import { WaitlistForm } from "@/components/landing/waitlist-form"
import { LayoutGridIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ModeToggle } from "@/components/mode-toggle"
import { SITE_NAME, SITE_URL } from "@/lib/seo"

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
})

const LANDING_DESCRIPTION =
  "Diário de álbuns, estatísticas do que você ouve e um Wrapped todo mês. A Discows está chegando: entre na lista de espera."

export const metadata: Metadata = {
  description: LANDING_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { description: LANDING_DESCRIPTION },
  twitter: { description: LANDING_DESCRIPTION },
}

// A WebSite entry helps search engines understand the site as a single
// entity (and is a prerequisite for a sitelinks search box in results).
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  description: LANDING_DESCRIPTION,
  url: SITE_URL,
}

export default function HomePage() {
  return (
    <div
      className={`${plusJakartaSans.className} relative flex min-h-dvh w-full flex-col overflow-x-hidden bg-background text-foreground`}
    >
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <div className="absolute top-4 right-4 z-30 sm:top-6 sm:right-8">
        <ModeToggle />
      </div>

      <div className="w-full shrink-0 px-4 pt-4 sm:px-8 sm:pt-6">
        <LandingHeader />
      </div>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-10 px-4 py-10 lg:grid-cols-[1fr_minmax(0,30rem)] lg:gap-16">
        <section className="flex min-w-0 flex-col items-center gap-8 text-center lg:items-start lg:text-left">
          <div className="flex flex-col items-center gap-4 lg:items-start">
            <Badge variant="outline">Em breve</Badge>
            <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              Tudo o que você ouve vira história, número e descoberta.
            </h2>
            <p className="max-w-xl text-base text-pretty text-muted-foreground sm:text-lg">
              Estamos construindo um lugar para quem é apaixonado por música e por estatística: diário de
              álbuns, reviews, números da sua escuta e um Wrapped todo mês, funcionando junto com o
              Spotify. Entre na lista para ser dos primeiros a testar.
            </p>
            <Button
              variant="outline"
              size="lg"
              className="h-10"
              render={<a href="#meus-9-albuns" />}
              nativeButton={false}
            >
              <LayoutGridIcon data-icon="inline-start" />
              Monte o Story dos seus 9 álbuns
            </Button>
          </div>
          <div className="w-full max-w-full overflow-hidden">
            <CoverFlow albums={LANDING_ALBUMS} autoPlayInterval={3800} />
          </div>
        </section>

        <section aria-label="Lista de espera" className="w-full">
          <WaitlistForm />
        </section>
      </main>

      <section
        id="meus-9-albuns"
        aria-labelledby="nine-albums-title"
        className="mx-auto flex w-full max-w-6xl scroll-mt-6 flex-col gap-8 px-4 py-16"
      >
        <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
          <Badge variant="outline">Para postar</Badge>
          <h2 id="nine-albums-title" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Os 9 álbuns que fizeram você
          </h2>
          <p className="max-w-2xl text-base text-pretty text-muted-foreground sm:text-lg">
            Escolha seus 9 álbuns, gere a imagem e poste no Story marcando a @discows.app.
          </p>
        </div>

        <NineAlbumsBuilder />

        <p className="text-center text-xs text-muted-foreground lg:text-left">
          Dados do{" "}
          <a href="https://musicbrainz.org/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
            MusicBrainz
          </a>{" "}
          · Capas do{" "}
          <a href="https://coverartarchive.org/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-foreground">
            Cover Art Archive
          </a>
        </p>
      </section>

      <div className="w-full shrink-0 px-4 sm:px-8">
        <LandingFooter />
      </div>
    </div>
  )
}
