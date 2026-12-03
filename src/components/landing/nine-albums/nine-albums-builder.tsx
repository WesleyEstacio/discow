"use client"

import { useState, useSyncExternalStore } from "react"
import { CopyIcon, DownloadIcon, ImageIcon, PlusIcon, Share2Icon, XIcon } from "lucide-react"
import { AlbumSearchDialog } from "@/components/landing/nine-albums/album-search-dialog"
import { CoverArtThumbnail } from "@/components/landing/nine-albums/cover-art-thumbnail"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  DISCOWS_INSTAGRAM_HANDLE,
  NINE_ALBUMS_MAX_HANDLE_LENGTH,
  NINE_ALBUMS_POSTER_THEMES,
  NINE_ALBUMS_POSTER_THEME_LABELS,
  NINE_ALBUMS_SLOT_COUNT,
  type NineAlbumsPick,
  type NineAlbumsPosterRequest,
  type NineAlbumsPosterTheme,
} from "@/lib/nine-albums/nine-albums-options"
import {
  downloadFile,
  isShareCancelledByUser,
  isTouchDeviceWithShareSheet,
} from "@/lib/share-image/share-image-file"

type AlbumSlot = NineAlbumsPick | null

type GeneratedStory = {
  file: File
  previewUrl: string
}

type StoryGenerationState =
  | { status: "idle" }
  | { status: "generating" }
  | { status: "failed"; message: string }

const STORY_FILE_NAME = "discows-meus-9-albuns.png"
const EMPTY_ALBUM_SLOTS: AlbumSlot[] = Array.from({ length: NINE_ALBUMS_SLOT_COUNT }, () => null)

function isPosterTheme(value: unknown): value is NineAlbumsPosterTheme {
  return NINE_ALBUMS_POSTER_THEMES.some((theme) => theme === value)
}

function subscribeToNothing() {
  return () => {}
}

let deviceCanShareImageFiles: boolean | null = null

function canShareImageFiles(): boolean {
  deviceCanShareImageFiles ??= isTouchDeviceWithShareSheet({
    files: [new File([""], STORY_FILE_NAME, { type: "image/png" })],
  })
  return deviceCanShareImageFiles
}

export function NineAlbumsBuilder() {
  const [albumSlots, setAlbumSlots] = useState<AlbumSlot[]>(EMPTY_ALBUM_SLOTS)
  const [slotBeingPicked, setSlotBeingPicked] = useState<number | null>(null)
  const [handle, setHandle] = useState("")
  const [theme, setTheme] = useState<NineAlbumsPosterTheme>("dark")
  const [generationState, setGenerationState] = useState<StoryGenerationState>({ status: "idle" })
  const [generatedStory, setGeneratedStory] = useState<GeneratedStory | null>(null)

  const pickedAlbums = albumSlots.filter((albumSlot): albumSlot is NineAlbumsPick => albumSlot !== null)
  const missingAlbumCount = NINE_ALBUMS_SLOT_COUNT - pickedAlbums.length
  const pickedReleaseGroupIds = new Set(pickedAlbums.map((album) => album.releaseGroupId))

  function placeAlbumInSlot(slotIndex: number, album: AlbumSlot) {
    setAlbumSlots((currentSlots) =>
      currentSlots.map((currentSlot, currentIndex) => (currentIndex === slotIndex ? album : currentSlot))
    )
  }

  function pickAlbum(album: NineAlbumsPick) {
    if (slotBeingPicked === null) return
    placeAlbumInSlot(slotBeingPicked, album)
    setSlotBeingPicked(null)
  }

  async function generateStory() {
    if (missingAlbumCount > 0) return

    setGenerationState({ status: "generating" })
    const posterRequest: NineAlbumsPosterRequest = {
      albums: pickedAlbums.map(({ releaseGroupId, title, artistName }) => ({ releaseGroupId, title, artistName })),
      handle: handle.trim(),
      theme,
    }

    try {
      const response = await fetch("/api/share/nine-albums", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(posterRequest),
      })
      if (!response.ok) throw new Error(`Story image failed with ${response.status}`)

      const storyFile = new File([await response.blob()], STORY_FILE_NAME, { type: "image/png" })
      setGeneratedStory({ file: storyFile, previewUrl: URL.createObjectURL(storyFile) })
      setGenerationState({ status: "idle" })
    } catch {
      setGenerationState({
        status: "failed",
        message: "Não foi possível gerar a imagem agora. Tente de novo em alguns segundos.",
      })
    }
  }

  return (
    <div className="grid w-full items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <section aria-labelledby="nine-albums-grid-title" className="mx-auto flex w-full max-w-xl flex-col gap-3 lg:mx-0">
        <div className="flex items-baseline justify-between gap-4">
          <h3 id="nine-albums-grid-title" className="font-semibold">
            Sua coleção
          </h3>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {pickedAlbums.length} de {NINE_ALBUMS_SLOT_COUNT} álbuns
          </p>
        </div>

        <ol className="grid w-full grid-cols-3 gap-2 sm:gap-3">
          {albumSlots.map((albumSlot, slotIndex) => (
            <li key={slotIndex} className="relative aspect-square">
              <AlbumSlotButton
                album={albumSlot}
                slotNumber={slotIndex + 1}
                onChoose={() => setSlotBeingPicked(slotIndex)}
                onRemove={() => placeAlbumInSlot(slotIndex, null)}
              />
            </li>
          ))}
        </ol>
      </section>

      <Card className="[--card-spacing:--spacing(6)]">
        <CardHeader>
          <CardTitle className="text-lg">Seu Story</CardTitle>
          <CardDescription>Uma imagem 1080×1920 pronta para postar e marcar a {DISCOWS_INSTAGRAM_HANDLE}.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="nine-albums-handle">Seu nome ou @</FieldLabel>
              <Input
                id="nine-albums-handle"
                value={handle}
                onChange={(event) => setHandle(event.target.value)}
                maxLength={NINE_ALBUMS_MAX_HANDLE_LENGTH}
                placeholder="@seuperfil"
                autoComplete="nickname"
                className="h-10"
              />
              <FieldDescription>Opcional. Aparece logo abaixo do título.</FieldDescription>
            </Field>

            <FieldSet>
              <FieldLegend id="nine-albums-theme-legend" variant="label">
                Fundo
              </FieldLegend>
              <RadioGroup
                value={theme}
                onValueChange={(selectedTheme) => {
                  if (isPosterTheme(selectedTheme)) setTheme(selectedTheme)
                }}
                aria-labelledby="nine-albums-theme-legend"
                className="grid-cols-2 gap-2"
              >
                {NINE_ALBUMS_POSTER_THEMES.map((posterTheme) => {
                  const radioId = `nine-albums-theme-${posterTheme}`

                  return (
                    <FieldLabel key={posterTheme} htmlFor={radioId}>
                      <Field orientation="horizontal">
                        <RadioGroupItem id={radioId} value={posterTheme} aria-labelledby={`${radioId}-title`} />
                        <FieldTitle id={`${radioId}-title`}>{NINE_ALBUMS_POSTER_THEME_LABELS[posterTheme]}</FieldTitle>
                      </Field>
                    </FieldLabel>
                  )
                })}
              </RadioGroup>
            </FieldSet>
          </FieldGroup>
        </CardContent>
        <CardFooter className="flex-col items-stretch gap-3">
          <Button
            type="button"
            size="lg"
            className="h-10 w-full"
            disabled={missingAlbumCount > 0 || generationState.status === "generating"}
            aria-busy={generationState.status === "generating"}
            onClick={generateStory}
          >
            <ImageIcon data-icon="inline-start" />
            {generationState.status === "generating" ? "Gerando imagem…" : "Gerar imagem do Story"}
          </Button>
          {missingAlbumCount > 0 ? (
            <p className="text-center text-sm text-muted-foreground">
              {missingAlbumCount === 1 ? "Falta 1 álbum" : `Faltam ${missingAlbumCount} álbuns`} para gerar a imagem.
            </p>
          ) : null}
          {generationState.status === "failed" ? (
            <p role="alert" className="text-center text-sm text-destructive">
              {generationState.message}
            </p>
          ) : null}
        </CardFooter>
      </Card>

      {slotBeingPicked !== null ? (
        <AlbumSearchDialog
          key={slotBeingPicked}
          slotNumber={slotBeingPicked + 1}
          pickedReleaseGroupIds={pickedReleaseGroupIds}
          onPick={pickAlbum}
          onClose={() => setSlotBeingPicked(null)}
        />
      ) : null}

      {generatedStory ? (
        <StoryReadyDialog
          key={generatedStory.previewUrl}
          story={generatedStory}
          onClose={() => {
            URL.revokeObjectURL(generatedStory.previewUrl)
            setGeneratedStory(null)
          }}
        />
      ) : null}
    </div>
  )
}

type AlbumSlotButtonProps = {
  album: AlbumSlot
  slotNumber: number
  onChoose: () => void
  onRemove: () => void
}

function AlbumSlotButton({ album, slotNumber, onChoose, onRemove }: AlbumSlotButtonProps) {
  const slotFocusClasses = "outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

  if (!album) {
    return (
      <button
        type="button"
        onClick={onChoose}
        className={`flex size-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 hover:text-primary ${slotFocusClasses}`}
      >
        <PlusIcon className="size-5" aria-hidden />
        <span className="text-xs">Álbum {slotNumber}</span>
        <span className="sr-only">Escolher álbum {slotNumber}</span>
      </button>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={onChoose}
        aria-label={`Trocar álbum ${slotNumber}: ${album.title}, de ${album.artistName}`}
        title={`${album.title} — ${album.artistName}`}
        className={`size-full overflow-hidden rounded-xl ${slotFocusClasses}`}
      >
        <CoverArtThumbnail releaseGroupId={album.releaseGroupId} size={500} className="size-full" />
      </button>
      <Button
        type="button"
        variant="secondary"
        size="icon-sm"
        onClick={onRemove}
        aria-label={`Remover ${album.title}`}
        className="absolute top-1.5 right-1.5 rounded-full"
      >
        <XIcon />
      </Button>
    </>
  )
}

type StoryReadyDialogProps = {
  story: GeneratedStory
  onClose: () => void
}

function StoryReadyDialog({ story, onClose }: StoryReadyDialogProps) {
  const canShareStory = useSyncExternalStore(subscribeToNothing, canShareImageFiles, () => false)
  const [handleCopyResult, setHandleCopyResult] = useState<"not-copied" | "copied" | "copy-blocked">("not-copied")
  const [downloadWasStarted, setDownloadWasStarted] = useState(false)

  async function shareStory() {
    try {
      await navigator.share({ files: [story.file] })
    } catch (error) {
      if (isShareCancelledByUser(error)) return
      downloadFile(story.file)
      setDownloadWasStarted(true)
    }
  }

  function downloadStory() {
    downloadFile(story.file)
    setDownloadWasStarted(true)
  }

  async function copyDiscowsHandle() {
    try {
      await navigator.clipboard.writeText(DISCOWS_INSTAGRAM_HANDLE)
      setHandleCopyResult("copied")
    } catch {
      setHandleCopyResult("copy-blocked")
    }
  }

  return (
    <Dialog open onOpenChange={(isOpen) => (isOpen ? undefined : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Seu Story está pronto</DialogTitle>
          <DialogDescription>
            Ao postar, marque a {DISCOWS_INSTAGRAM_HANDLE} no Story para a gente ver e repostar.
          </DialogDescription>
        </DialogHeader>

        {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the generated file */}
        <img
          src={story.previewUrl}
          alt="Prévia do Story com os seus 9 álbuns"
          className="mx-auto max-h-[50vh] w-auto rounded-lg ring-1 ring-foreground/10"
        />

        {handleCopyResult === "copy-blocked" ? (
          <p role="status" className="text-center text-sm text-muted-foreground">
            Seu navegador não deixou copiar. Ao postar, digite {DISCOWS_INSTAGRAM_HANDLE} no Story.
          </p>
        ) : null}

        {downloadWasStarted ? (
          <p role="status" className="text-center text-sm text-muted-foreground">
            Imagem baixada. Mande para o celular e poste no Instagram.
          </p>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" size="lg" onClick={copyDiscowsHandle}>
            <CopyIcon data-icon="inline-start" />
            {handleCopyResult === "copied" ? "Copiado!" : `Copiar ${DISCOWS_INSTAGRAM_HANDLE}`}
          </Button>
          {canShareStory ? (
            <Button type="button" size="lg" onClick={shareStory}>
              <Share2Icon data-icon="inline-start" />
              Compartilhar
            </Button>
          ) : (
            <Button type="button" size="lg" onClick={downloadStory}>
              <DownloadIcon data-icon="inline-start" />
              Baixar imagem
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
