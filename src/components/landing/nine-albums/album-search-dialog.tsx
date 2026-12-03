"use client"

import { useRef, useState } from "react"
import { CheckIcon, SearchIcon } from "lucide-react"
import { CoverArtThumbnail } from "@/components/landing/nine-albums/cover-art-thumbnail"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { MusicBrainzBusyError, searchMusicBrainzAlbums } from "@/lib/nine-albums/musicbrainz-album-search"
import type { NineAlbumsPick } from "@/lib/nine-albums/nine-albums-options"

const MINIMUM_SEARCH_LENGTH = 2
const BUSY_RETRY_DELAY_MS = 1200

type AlbumSearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "done"; results: NineAlbumsPick[] }
  | { status: "failed"; message: string }

type AlbumSearchDialogProps = {
  slotNumber: number
  pickedReleaseGroupIds: ReadonlySet<string>
  onPick: (pick: NineAlbumsPick) => void
  onClose: () => void
}

function waitFor(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function searchWithOneRetryWhenBusy(searchText: string, abortSignal: AbortSignal) {
  try {
    return await searchMusicBrainzAlbums(searchText, abortSignal)
  } catch (error) {
    if (!(error instanceof MusicBrainzBusyError)) throw error
    await waitFor(BUSY_RETRY_DELAY_MS)
    return searchMusicBrainzAlbums(searchText, abortSignal)
  }
}

export function AlbumSearchDialog({ slotNumber, pickedReleaseGroupIds, onPick, onClose }: AlbumSearchDialogProps) {
  const [searchState, setSearchState] = useState<AlbumSearchState>({ status: "idle" })
  const runningSearch = useRef<AbortController | null>(null)

  async function searchAlbums(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const searchText = String(new FormData(event.currentTarget).get("albumSearch") ?? "").trim()
    if (searchText.length < MINIMUM_SEARCH_LENGTH) return

    runningSearch.current?.abort()
    const searchController = new AbortController()
    runningSearch.current = searchController
    setSearchState({ status: "searching" })

    try {
      const results = await searchWithOneRetryWhenBusy(searchText, searchController.signal)
      setSearchState({ status: "done", results })
    } catch (error) {
      if (searchController.signal.aborted) return
      setSearchState({
        status: "failed",
        message:
          error instanceof MusicBrainzBusyError
            ? "O MusicBrainz está ocupado agora. Espere alguns segundos e busque de novo."
            : "Não foi possível buscar agora. Confira sua conexão e tente de novo.",
      })
    }
  }

  function closeDialog(isOpen: boolean) {
    if (isOpen) return
    runningSearch.current?.abort()
    onClose()
  }

  return (
    <Dialog open onOpenChange={closeDialog}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Escolher o álbum {slotNumber}</DialogTitle>
          <DialogDescription>Busque pelo nome do álbum e do artista, por exemplo “radiohead ok computer”.</DialogDescription>
        </DialogHeader>

        <form onSubmit={searchAlbums} role="search" className="flex gap-2">
          <Input
            name="albumSearch"
            type="search"
            autoFocus
            autoComplete="off"
            minLength={MINIMUM_SEARCH_LENGTH}
            placeholder="Álbum ou artista"
            aria-label="Buscar álbum"
            className="h-9"
          />
          <Button type="submit" size="lg" disabled={searchState.status === "searching"}>
            <SearchIcon data-icon="inline-start" />
            Buscar
          </Button>
        </form>

        <AlbumSearchResults
          searchState={searchState}
          pickedReleaseGroupIds={pickedReleaseGroupIds}
          onPick={onPick}
        />
      </DialogContent>
    </Dialog>
  )
}

type AlbumSearchResultsProps = {
  searchState: AlbumSearchState
  pickedReleaseGroupIds: ReadonlySet<string>
  onPick: (pick: NineAlbumsPick) => void
}

function AlbumSearchResults({ searchState, pickedReleaseGroupIds, onPick }: AlbumSearchResultsProps) {
  if (searchState.status === "idle") return null

  if (searchState.status === "searching") {
    return (
      <p role="status" className="py-6 text-center text-muted-foreground">
        Buscando álbuns…
      </p>
    )
  }

  if (searchState.status === "failed") {
    return (
      <p role="alert" className="py-6 text-center text-destructive">
        {searchState.message}
      </p>
    )
  }

  if (searchState.results.length === 0) {
    return (
      <p role="status" className="py-6 text-center text-muted-foreground">
        Nenhum álbum encontrado. Tente escrever o nome do artista junto.
      </p>
    )
  }

  return (
    <ScrollArea className="-mx-4 max-h-[min(24rem,55vh)]">
      <ul aria-label="Resultados da busca" className="flex flex-col gap-1 px-4">
        {searchState.results.map((result) => {
          const isAlreadyPicked = pickedReleaseGroupIds.has(result.releaseGroupId)

          return (
            <li key={result.releaseGroupId}>
              <button
                type="button"
                disabled={isAlreadyPicked}
                onClick={() => onPick(result)}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left outline-none transition-colors hover:bg-primary/10 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <CoverArtThumbnail releaseGroupId={result.releaseGroupId} size={250} className="size-12 shrink-0 rounded-md" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{result.title}</span>
                  <span className="truncate text-muted-foreground">
                    {[result.artistName, result.releaseYear].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {isAlreadyPicked ? (
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                    <CheckIcon className="size-3.5" aria-hidden />
                    Já escolhido
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>
    </ScrollArea>
  )
}
