"use client"

import { useActionState } from "react"
import {
  ArrowRightIcon,
  ChartColumnIcon,
  CheckCircle2Icon,
  CompassIcon,
  NotebookPenIcon,
  SparklesIcon,
  type LucideIcon,
} from "lucide-react"
import { FormSubmitButton } from "@/components/studio/form-submit-button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { joinWaitlistAction, type WaitlistFormState } from "@/lib/waitlist/waitlist-actions"
import {
  LASTFM_USAGE_ANSWERS,
  LASTFM_USAGE_LABELS,
  WAITLIST_INTERESTS,
  WAITLIST_INTEREST_LABELS,
  type WaitlistInterest,
} from "@/lib/waitlist/waitlist-options"

const INITIAL_WAITLIST_FORM_STATE: WaitlistFormState = {
  status: "idle",
  errors: {},
  message: null,
  submittedEmail: "",
}

const WAITLIST_INTEREST_ICONS: Record<WaitlistInterest, LucideIcon> = {
  "listening-stats": ChartColumnIcon,
  "monthly-wrapped": SparklesIcon,
  "album-diary": NotebookPenIcon,
  "album-discovery": CompassIcon,
}

function toFieldErrors(messages: string[] | undefined) {
  return messages?.map((message) => ({ message }))
}

export function WaitlistForm() {
  const [formState, formAction] = useActionState(joinWaitlistAction, INITIAL_WAITLIST_FORM_STATE)

  if (formState.status === "joined") {
    return (
      <Card className="[--card-spacing:--spacing(6)]">
        <CardHeader className="justify-items-center text-center">
          <CheckCircle2Icon className="mb-2 size-10 text-primary" aria-hidden />
          <CardTitle className="text-lg">Você está na lista!</CardTitle>
          <CardDescription>
            Assim que abrirmos, você recebe um e-mail. Enquanto isso, acompanhe as novidades no Instagram.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <CardTitle className="text-lg">Entre na lista de espera</CardTitle>
        <CardDescription>Seja dos primeiros a testar a Discows quando ela abrir.</CardDescription>
      </CardHeader>

      <form action={formAction} noValidate className="contents">
        <CardContent>
          <FieldGroup>
            <Field data-invalid={Boolean(formState.errors.email)}>
              <FieldLabel htmlFor="waitlist-email">E-mail</FieldLabel>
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
                className="h-10"
              />
              <FieldError errors={toFieldErrors(formState.errors.email)} />
            </Field>

            <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">Opcional</FieldSeparator>

            <FieldSet>
              <FieldLegend variant="label">O que mais te interessa?</FieldLegend>
              <FieldDescription>Marque quantas quiser. Ajuda a decidir o que construir primeiro.</FieldDescription>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {WAITLIST_INTERESTS.map((interest) => {
                  const InterestIcon = WAITLIST_INTEREST_ICONS[interest]
                  const checkboxId = `waitlist-interest-${interest}`

                  return (
                    <FieldLabel key={interest} htmlFor={checkboxId}>
                      <Field orientation="horizontal">
                        <Checkbox id={checkboxId} name="interests" value={interest} aria-labelledby={`${checkboxId}-title`} />
                        <FieldTitle id={`${checkboxId}-title`}>
                          <InterestIcon className="size-4 text-muted-foreground" aria-hidden />
                          {WAITLIST_INTEREST_LABELS[interest]}
                        </FieldTitle>
                      </Field>
                    </FieldLabel>
                  )
                })}
              </div>
            </FieldSet>

            <FieldSet>
              <FieldLegend id="waitlist-lastfm-legend" variant="label">Você usa o Last.fm?</FieldLegend>
              <RadioGroup name="lastfmUsage" aria-labelledby="waitlist-lastfm-legend" className="grid-cols-1 gap-2 sm:grid-cols-3">
                {LASTFM_USAGE_ANSWERS.map((answer) => {
                  const radioId = `waitlist-lastfm-${answer}`

                  return (
                    <FieldLabel key={answer} htmlFor={radioId}>
                      <Field orientation="horizontal">
                        <RadioGroupItem id={radioId} value={answer} aria-labelledby={`${radioId}-title`} />
                        <FieldTitle id={`${radioId}-title`}>{LASTFM_USAGE_LABELS[answer]}</FieldTitle>
                      </Field>
                    </FieldLabel>
                  )
                })}
              </RadioGroup>
            </FieldSet>
          </FieldGroup>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-4">
          <Field orientation="horizontal" data-invalid={Boolean(formState.errors.emailConsent)}>
            <Checkbox
              id="waitlist-email-consent"
              name="emailConsent"
              required
              aria-invalid={Boolean(formState.errors.emailConsent)}
            />
            <FieldContent>
              <FieldLabel htmlFor="waitlist-email-consent" className="font-normal text-muted-foreground">
                Quero receber um e-mail quando a Discows abrir. Dá para sair da lista a qualquer momento.
              </FieldLabel>
              <FieldError errors={toFieldErrors(formState.errors.emailConsent)} />
            </FieldContent>
          </Field>

          <FormSubmitButton pendingLabel="Entrando na lista…" size="lg" className="h-10 w-full">
            Entrar na lista de espera
            <ArrowRightIcon data-icon="inline-end" />
          </FormSubmitButton>

          {formState.message ? (
            <p role="alert" className="text-sm text-destructive">
              {formState.message}
            </p>
          ) : null}
        </CardFooter>
      </form>
    </Card>
  )
}
