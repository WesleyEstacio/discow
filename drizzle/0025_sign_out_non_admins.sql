-- The app is closed to the public: end every open session of non-admin
-- accounts. Their users, reviews and favorites stay untouched for when the
-- app reopens; Auth.js now refuses their sign-in (see src/auth.ts).
DELETE FROM "session" WHERE "user_id" IN (SELECT "id" FROM "user" WHERE "role" <> 'admin');
