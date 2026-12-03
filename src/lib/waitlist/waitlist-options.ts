export const WAITLIST_INTERESTS = [
  "listening-stats",
  "monthly-wrapped",
  "album-diary",
  "album-discovery",
] as const

export type WaitlistInterest = (typeof WAITLIST_INTERESTS)[number]

export const WAITLIST_INTEREST_LABELS: Record<WaitlistInterest, string> = {
  "listening-stats": "Minhas estatísticas",
  "monthly-wrapped": "Wrapped mensal",
  "album-diary": "Diário de álbuns",
  "album-discovery": "Descobrir álbuns",
}

export const LASTFM_USAGE_ANSWERS = ["uses-lastfm", "does-not-use", "does-not-know"] as const

export type LastfmUsageAnswer = (typeof LASTFM_USAGE_ANSWERS)[number]

export const LASTFM_USAGE_LABELS: Record<LastfmUsageAnswer, string> = {
  "uses-lastfm": "Uso",
  "does-not-use": "Não uso",
  "does-not-know": "O que é?",
}
