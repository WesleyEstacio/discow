export const WAITLIST_INTERESTS = [
  "listening-stats",
  "monthly-wrapped",
  "album-diary",
  "album-discovery",
] as const

export type WaitlistInterest = (typeof WAITLIST_INTERESTS)[number]

export const WAITLIST_INTEREST_LABELS: Record<WaitlistInterest, string> = {
  "listening-stats": "Estatísticas do que eu ouço",
  "monthly-wrapped": "Um Wrapped todo mês",
  "album-diary": "Diário e reviews de álbuns",
  "album-discovery": "Descobrir álbuns novos",
}

export const LASTFM_USAGE_ANSWERS = ["uses-lastfm", "does-not-use", "does-not-know"] as const

export type LastfmUsageAnswer = (typeof LASTFM_USAGE_ANSWERS)[number]

export const LASTFM_USAGE_LABELS: Record<LastfmUsageAnswer, string> = {
  "uses-lastfm": "Sim, uso",
  "does-not-use": "Não uso",
  "does-not-know": "Não sei o que é",
}
