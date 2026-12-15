"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { checkServerActionRateLimit } from "@/lib/rate-limit"
import { requireStudioAdmin } from "@/lib/studio/admin"
import { ColorMeSuggestionError, suggestColorMeAlbums, type ColorMeSuggestion } from "@/lib/studio/color-me-suggestions"

const MAX_SUGGESTED_ALBUMS = 7

const suggestionRequestSchema = z.object({
  seedAlbumId: z.string().min(1).max(64),
  albumsToSuggest: z.number().int().min(1).max(MAX_SUGGESTED_ALBUMS),
  chosenPaletteHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable(),
})

export type ColorMeSuggestionActionResult = ({ success: true } & ColorMeSuggestion) | { success: false; error: string }

export async function suggestColorMeAlbumsAction(
  seedAlbumId: string,
  albumsToSuggest: number,
  chosenPaletteHex: string | null
): Promise<ColorMeSuggestionActionResult> {
  await requireStudioAdmin()
  const rateLimit = await checkServerActionRateLimit({ key: "studio:color-me-suggestions", limit: 6 })
  if (!rateLimit.success) return { success: false, error: "Muitas sugestões seguidas. Espere um minuto e tente de novo." }

  const request = suggestionRequestSchema.safeParse({ seedAlbumId, albumsToSuggest, chosenPaletteHex })
  if (!request.success) return { success: false, error: "Escolha um disco para começar." }

  try {
    const suggestion = await suggestColorMeAlbums(request.data.seedAlbumId, request.data.albumsToSuggest, request.data.chosenPaletteHex)
    revalidatePath("/studio/create", "layout")
    revalidatePath("/studio/music", "layout")
    return { success: true, ...suggestion }
  } catch (error) {
    if (error instanceof ColorMeSuggestionError) return { success: false, error: error.message }
    console.error("Color Me Discows suggestion failed", error)
    return { success: false, error: "Não foi possível sugerir discos agora. Tente de novo em instantes." }
  }
}
