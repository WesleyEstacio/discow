import "server-only"
import type { z } from "zod"

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models"
// Flash models often answer in seconds but sometimes stall for minutes or
// reject calls under heavy demand. Each is given a short time and, when it
// fails that way, the next one is tried. The "latest" alias comes last so a
// retired version never leaves the studio with no model. GEMINI_MODEL, when
// set, is tried first.
const FALLBACK_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"]
const GEMINI_TIMEOUT_PER_MODEL_MS = 20_000
const RETRYABLE_STATUS_CODES = new Set([404, 429, 500, 503, 504])

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } }

// The subset of OpenAPI schema Gemini accepts for structured output.
export type GeminiResponseSchema =
  | { type: "STRING"; description?: string }
  | { type: "ARRAY"; items: GeminiResponseSchema; description?: string }
  | { type: "OBJECT"; properties: Record<string, GeminiResponseSchema>; required: string[]; description?: string }

type GeminiGenerateContentResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[]
}

class RetryableGeminiError extends Error {}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY)
}

function geminiModelsInOrder(): string[] {
  const configuredModel = process.env.GEMINI_MODEL?.trim()
  return [...new Set([...(configuredModel ? [configuredModel] : []), ...FALLBACK_GEMINI_MODELS])]
}

async function requestGeminiAnswerText(apiKey: string, model: string, requestBody: string): Promise<string> {
  let response: Response
  try {
    response = await fetch(`${GEMINI_API_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: requestBody,
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_PER_MODEL_MS),
    })
  } catch (error) {
    throw new RetryableGeminiError(`Gemini model ${model} did not answer in time`, { cause: error })
  }
  if (RETRYABLE_STATUS_CODES.has(response.status)) {
    throw new RetryableGeminiError(`Gemini model ${model} answered with status ${response.status}`)
  }
  if (!response.ok) throw new Error(`Gemini request failed with status ${response.status}`)

  const body = (await response.json()) as GeminiGenerateContentResponse
  return body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? ""
}

// Asks Gemini for JSON in a fixed shape and validates it before anyone uses
// it: the model's answer is a suggestion, never trusted as is.
export async function generateGeminiJson<OutputSchema extends z.ZodType>({
  parts,
  responseSchema,
  outputSchema,
}: {
  parts: GeminiPart[]
  responseSchema: GeminiResponseSchema
  outputSchema: OutputSchema
}): Promise<z.infer<OutputSchema>> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured")

  // A short "low" reasoning is enough to pick records and keeps answers fast.
  const requestBody = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", responseSchema, thinkingConfig: { thinkingLevel: "low" } },
  })

  const retryableErrors: RetryableGeminiError[] = []
  for (const model of geminiModelsInOrder()) {
    try {
      return outputSchema.parse(JSON.parse(await requestGeminiAnswerText(apiKey, model, requestBody)))
    } catch (error) {
      if (!(error instanceof RetryableGeminiError)) throw error
      console.warn(error.message)
      retryableErrors.push(error)
    }
  }
  throw new AggregateError(retryableErrors, "No Gemini model answered")
}
