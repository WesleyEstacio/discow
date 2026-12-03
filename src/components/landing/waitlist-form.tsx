"use client"

import { useActionState } from "react"
import { CheckCircle2Icon } from "lucide-react"
import { FormSubmitButton } from "@/components/studio/form-submit-button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { joinWaitlistAction, type WaitlistFormState } from "@/lib/waitlist/waitlist-actions"
import {
  LASTFM_USAGE_ANSWERS,
  LASTFM_USAGE_LABELS,
  WAITLIST_INTERESTS,
  WAITLIST_INTEREST_LABELS,
} from "@/lib/waitlist/waitlist-options"

const INITIAL_WAITLIST_FORM_STATE: WaitlistFormState = {
  status: "idle",
  errors: {},
  message: null,
  submittedEmail: "",
}

function toFieldErrors(messages: string[] | undefined) {
  return messages?.map((message) => ({ message }))
}

export function WaitlistForm() {
  const [formState, formAction] = useActionState(joinWaitlistAction, INITIAL_WAITLIST_FORM_STATE)

  if (formState.status === "joined") {
    return (
      <div
        role="status"
        className="flex flex-col items-center gap-3 rounded-xl border bg-card p-6 text-center text-card-foreground"
      >
        <CheckCircle2Icon className="size-8 text-primary" aria-hidden />
        <p className="text-lg font-semibold">Você está na lista!</p>
        <p className="text-sm text-muted-foreground">
          Assim que abrirmos, você recebe um e-mail. Enquanto isso, acompanhe as novidades no Instagram.
        </p>
      </div>
    )
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6 rounded-xl border bg-card p-6 text-card-foreground">
      <FieldGroup>
        <Field data-invalid={Boolean(formState.errors.email)}>
          <FieldLabel htmlFor="waitlist-email">Seu e-mail</FieldLabel>
          <Input
            key={formState.submittedEmail}
            id="waitlist-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@email.com"
            defaultValue={formState.submittedEmail}
            required
            aria-invalid={Boolean(formState.errors.email)}
          />
          <FieldError errors={toFieldErrors(formState.errors.email)} />
        </Field>

        <FieldSet>
          <FieldLegend variant="label">O que mais te interessa?</FieldLegend>
          <FieldDescription>Opcional. Ajuda a decidir o que construir primeiro.</FieldDescription>
          <FieldGroup className="gap-3">
            {WAITLIST_INTERESTS.map((interest) => (
              <Field key={interest} orientation="horizontal">
                <Checkbox id={`waitlist-interest-${interest}`} name="interests" value={interest} />
                <FieldLabel htmlFor={`waitlist-interest-${interest}`} className="font-normal">
                  {WAITLIST_INTEREST_LABELS[interest]}
                </FieldLabel>
              </Field>
            ))}
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend variant="label">Você usa o Last.fm?</FieldLegend>
          <RadioGroup name="lastfmUsage" className="gap-3">
            {LASTFM_USAGE_ANSWERS.map((answer) => (
              <Field key={answer} orientation="horizontal">
                <RadioGroupItem id={`waitlist-lastfm-${answer}`} value={answer} />
                <FieldLabel htmlFor={`waitlist-lastfm-${answer}`} className="font-normal">
                  {LASTFM_USAGE_LABELS[answer]}
                </FieldLabel>
              </Field>
            ))}
          </RadioGroup>
        </FieldSet>

        <Field orientation="horizontal" data-invalid={Boolean(formState.errors.emailConsent)}>
          <Checkbox
            id="waitlist-email-consent"
            name="emailConsent"
            required
            aria-invalid={Boolean(formState.errors.emailConsent)}
          />
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="waitlist-email-consent" className="font-normal">
              Quero receber um e-mail da Discows quando o app abrir. Dá para sair da lista a qualquer momento.
            </FieldLabel>
            <FieldError errors={toFieldErrors(formState.errors.emailConsent)} />
          </div>
        </Field>
      </FieldGroup>

      <div className="flex flex-col gap-3">
        <FormSubmitButton pendingLabel="Entrando na lista…" className="h-auto py-3 uppercase">
          Entrar na lista de espera
        </FormSubmitButton>
        {formState.message ? (
          <p role="alert" className="text-sm text-destructive">
            {formState.message}
          </p>
        ) : null}
      </div>
    </form>
  )
}
