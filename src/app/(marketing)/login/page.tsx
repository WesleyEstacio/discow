import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { auth } from "@/auth"
import { GoogleIcon } from "@/components/google-icon"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { signInWithGoogle } from "@/lib/auth-actions"
import { isStudioAdmin } from "@/lib/studio/admin"

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: false },
}

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const [{ error }, session] = await Promise.all([searchParams, auth()])
  if (isStudioAdmin(session?.user)) redirect("/studio")

  const accessWasDenied = error === "AccessDenied"

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Entrar na Discows</CardTitle>
          <CardDescription>Acesso restrito à equipe enquanto o app está fechado.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {accessWasDenied ? (
            <p role="alert" className="text-sm text-destructive">
              Essa conta não tem acesso. Se quiser testar a Discows, entre na lista de espera na página inicial.
            </p>
          ) : null}
          <form action={signInWithGoogle}>
            <input type="hidden" name="callbackUrl" value="/studio" />
            <Button type="submit" variant="outline" className="h-auto w-full px-6 py-3 uppercase">
              <GoogleIcon data-icon="inline-start" className="size-4" />
              Continuar com Google
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
