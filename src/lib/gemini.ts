import "server-only"
import type { z } from "zod"

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models"
// Flash models often answer in seconds but sometimes stall for a minute or
// reject calls under heavy demand. So the first model is asked, and when it
// fails, or has not answered after a few seconds, the next one is asked too;
// the first valid answer wins. The "latest" alias comes last so a retired
// version never leaves the studio with no model. GEMINI_MODEL, when set, is
// asked first.
const FALLBACK_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"]
const NEXT_MODEL_DELAY_MS = 8_000
const GEMINI_TIMEOUT_PER_MODEL_MS = 30_000

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } }

// The subset of OpenAPI schema Gemini accepts for structured output.
export type GeminiResponseSchema =
  | { type: "STRING"; description?: string }
  | { type: "ARRAY"; items: GeminiResponseSchema; description?: string }
  | { type: "OBJECT"; properties: Record<string, GeminiResponseSchema>; required: string[]; description?: string }

type GeminiGenerateContentResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[]
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY)
}

function geminiModelsInOrder(): string[] {
  const configuredModel = process.env.GEMINI_MODEL?.trim()
  return [...new Set([...(configuredModel ? [configuredModel] : []), ...FALLBACK_GEMINI_MODELS])]
}

async function requestGeminiAnswerText(apiKey: string, model: string, requestBody: string, stopSignal: AbortSignal): Promise<string> {
  const response = await fetch(`${GEMINI_API_URL}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: requestBody,
    signal: AbortSignal.any([stopSignal, AbortSignal.timeout(GEMINI_TIMEOUT_PER_MODEL_MS)]),
  })
  if (!response.ok) throw new Error(`Gemini model ${model} answered with status ${response.status}`)

  const body = (await response.json()) as GeminiGenerateContentResponse
  return body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? ""
}

// Asks Gemini for JSON in a fixed shape and validates it before anyone uses
// it: the model's answer is a suggestion, never trusted as is. An answer in
// the wrong shape counts as a failure, and the next model is asked.
export async function generateGeminiJson<OutputSchema extends z.ZodType>({
  parts,
  responseSchema,
  outputSchema,
  giveUpSignal,
}: {
  parts: GeminiPart[]
  responseSchema: GeminiResponseSchema
  outputSchema: OutputSchema
  giveUpSignal?: AbortSignal
}): Promise<z.infer<OutputSchema>> {
  const configuredApiKey = process.env.GEMINI_API_KEY
  if (!configuredApiKey) throw new Error("GEMINI_API_KEY is not configured")
  const apiKey: string = configuredApiKey

  // A short "low" reasoning is enough to pick records and keeps answers fast.
  const requestBody = JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: { responseMimeType: "application/json", responseSchema, thinkingConfig: { thinkingLevel: "low" } },
  })
  const modelsToAsk = geminiModelsInOrder()

  return new Promise((resolve, reject) => {
    const stopEveryRequest = new AbortController()
    const failures: unknown[] = []
    let nextModelIndex = 0
    let requestsInFlight = 0
    let nextModelTimer: ReturnType<typeof setTimeout> | undefined

    function giveUp() {
      clearTimeout(nextModelTimer)
      stopEveryRequest.abort()
      reject(new Error("Gemini did not answer within the time limit"))
    }
    if (giveUpSignal?.aborted) return giveUp()
    giveUpSignal?.addEventListener("abort", giveUp, { once: true })

    function askNextModel() {
      clearTimeout(nextModelTimer)
      if (stopEveryRequest.signal.aborted) return
      const model = modelsToAsk[nextModelIndex]
      if (!model) {
        if (requestsInFlight === 0) reject(new AggregateError(failures, "No Gemini model answered"))
        return
      }
      nextModelIndex += 1
      requestsInFlight += 1
      nextModelTimer = setTimeout(askNextModel, NEXT_MODEL_DELAY_MS)

      requestGeminiAnswerText(apiKey, model, requestBody, stopEveryRequest.signal)
        .then((answerText) => outputSchema.parse(JSON.parse(answerText)))
        .then(
          (answer: z.infer<OutputSchema>) => {
            clearTimeout(nextModelTimer)
            stopEveryRequest.abort()
            resolve(answer)
          },
          (error: unknown) => {
            requestsInFlight -= 1
            if (stopEveryRequest.signal.aborted) return
            console.warn(`Gemini model ${model} failed`, error instanceof Error ? error.message : error)
            failures.push(error)
            askNextModel()
          }
        )
    }

    askNextModel()
  })
}
