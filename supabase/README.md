# Supabase setup (one time)

1. **Project**: supabase.com > New project (Free plan). Note the region and the DB password.
2. **Schema**: Dashboard > SQL Editor > New query > paste `supabase/schema.sql` > Run.
   Expect "Success. No rows returned". Re-running it is safe.
   **Already ran it before the grants were added?** Run the whole file again: without the
   `grant` lines at the end every request fails with `42501 permission denied for table ...`.
3. **Email code (6 digits)**: Authentication > Emails > Templates > "Magic Link": make the
   body show the code, e.g. `<p>Your code: {{ .Token }}</p>` (the app asks for the code, not the link).
   Authentication > Sign In / Providers > Email: enabled; OTP length 6.
4. **Create your user first, then close sign-up**:
   Authentication > Users > Add user > Create new user (your email, tick "Auto Confirm User").
   Then Authentication > Sign In / Providers > turn **off** "Allow new users to sign up".
   (The app must call `signInWithOtp` with `shouldCreateUser: false`.)
5. **Keys**: Project Settings > API Keys: copy the Project URL and the publishable key
   (`sb_publishable_...`; the legacy "anon" key also works). Never use the secret / service_role key in the app.
6. **GitHub**: repo > Settings > Secrets and variables > Actions > Variables > add
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. For local dev put them in `.env.local` (not committed).
7. **Check**: Table Editor shows `exercises`, `routines`, `workouts`, `photos` with RLS enabled;
   Storage shows a private `photos` bucket.

Free tier: the project pauses after 1 week without activity (resume it in the dashboard).
