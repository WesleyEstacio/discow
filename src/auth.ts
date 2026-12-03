import NextAuth from "next-auth"
import Google from "next-auth/providers/google"
import { DrizzleAdapter } from "@auth/drizzle-adapter"
import { db } from "@/lib/db"
import { accounts, sessions, users, verificationTokens } from "@/lib/db/schema"
import { ensureJoinedTag } from "@/lib/tags"
import { isUserRole, type UserRole } from "@/lib/user-role"
import { ensureUsername } from "@/lib/username"

// The Auth.js `AdapterUser` type doesn't know about our custom `username`
// and `role` columns, even though the Drizzle adapter reads them from the
// database - so we read them off with a small local cast instead of fighting
// the library types.
function readUsername(user: object): string | null {
  const value = (user as { username?: unknown }).username
  return typeof value === "string" ? value : null
}

function readRole(user: object): UserRole {
  const value = (user as { role?: unknown }).role
  return isUserRole(value) ? value : "user"
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  providers: [Google],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "database",
  },
  callbacks: {
    // The app is closed to the public: only existing admin accounts can sign
    // in. A brand-new Google account has no role yet, so it's turned away
    // here before the adapter ever creates a user row for it.
    signIn({ user }) {
      return readRole(user) === "admin"
    },
    session({ session, user }) {
      session.user.id = user.id
      session.user.username = readUsername(user)
      session.user.role = readRole(user)
      return session
    },
  },
  events: {
    // Fires once, right after the adapter creates the row for a brand-new
    // account.
    async createUser({ user }) {
      if (user.id) {
        await ensureUsername(user.id, user.name)
        await ensureJoinedTag(user.id)
      }
    },
    // Fires on every sign-in (including the first one, right after
    // createUser above). Backfills a username/joined-tag for accounts that
    // existed before these features shipped; a no-op for everyone else since
    // both are idempotent (username only touches rows with none yet, and the
    // joined tag has a primary key on (userId, key)).
    async signIn({ user }) {
      if (user.id) {
        await ensureUsername(user.id, user.name)
        await ensureJoinedTag(user.id)
      }
    },
  },
})
