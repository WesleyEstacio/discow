"use server"

import { z } from "zod"
import { db } from "@/lib/db"
import { waitlistEntries } from "@/lib/db/schema"
import { checkServerActionRateLimit } from "@/lib/rate-limit"
import { LASTFM_USAGE_ANSWERS, WAITLIST_INTERESTS } from "@/lib/waitlist/waitlist-options"

export type WaitlistFormState = {
  status: "idle" | "joined" | "error"
  errors: {
    email?: string[]
    emailConsent?: string[]
  }
  message: string | null
  submittedEmail: string
}

const waitlistFormSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "Esse e-mail é longo demais.")
    .pipe(z.email("Digite um e-mail válido.")),
  interests: z.array(z.enum(WAITLIST_INTERESTS)).max(WAITLIST_INTERESTS.length),
  lastfmUsage: z.enum(LASTFM_USAGE_ANSWERS).nullable(),
  emailConsent: z.literal("on", "Aceite receber o e-mail de aviso para entrar na lista."),
})

function readOptionalText(formData: FormData, fieldName: string): string | null {
  const value = formData.get(fieldName)
  return typeof value === "string" && value ? value : null
}

export async function joinWaitlistAction(
  _previousState: WaitlistFormState,
  formData: FormData
): Promise<WaitlistFormState> {
  const submittedEmail = readOptionalText(formData, "email") ?? ""
  const rateLimit = await checkServerActionRateLimit({ key: "waitlist:join", limit: 5 })
  if (!rateLimit.success) {
    return {
      status: "error",
      errors: {},
      message: "Muitas tentativas seguidas. Espere um minuto e tente de novo.",
      submittedEmail,
    }
  }

  const parsedForm = waitlistFormSchema.safeParse({
    email: submittedEmail,
    interests: formData.getAll("interests"),
    lastfmUsage: readOptionalText(formData, "lastfmUsage"),
    emailConsent: formData.get("emailConsent"),
  })

  if (!parsedForm.success) {
    const fieldErrors = z.flattenError(parsedForm.error).fieldErrors
    return {
      status: "error",
      errors: { email: fieldErrors.email, emailConsent: fieldErrors.emailConsent },
      message: null,
      submittedEmail,
    }
  }

  const { email, interests, lastfmUsage } = parsedForm.data

  // Same answer whether or not the e-mail was already on the list, so the
  // form can't be used to find out who signed up.
  await db
    .insert(waitlistEntries)
    .values({ email, interests, lastfmUsage, emailConsentAt: new Date() })
    .onConflictDoNothing({ target: waitlistEntries.email })

  return { status: "joined", errors: {}, message: null, submittedEmail }
}
