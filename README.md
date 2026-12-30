# Englishcool Academy by April Fonseca (Next.js + Vercel)

A starter web app for English classes with:
- **Y2K Pastel Teacher Mode** vs **Student View** switcher
- **Teacher Availability Calendar** (toggle/add slots as teacher; book slots as student)
- **Next Class Reminders** for both teacher and students
- **Course & Lesson Management** plus student enrollment toggles

## Quick Start in VS Code

```bash
npm install
npm run dev
```

## Authentication setup

The portal has two built-in accounts: `admin` (administrator) and `abril` (student). Configure their passwords and a random session-signing secret in `.env.local` for local development. Student accounts created by the administrator are stored in Supabase `public.app_users`; apply the SQL migrations in `supabase/migrations` and configure `NEXT_PUBLIC_SUPABASE_URL` plus the server-only `SUPABASE_SERVICE_ROLE_KEY` in Vercel. Never expose the service role key in a `NEXT_PUBLIC_` variable. Use `.env.example` as the variable-name template; do not commit real credentials.

```env
ADMIN_PASSWORD=your-admin-password
STUDENT_PASSWORD=your-student-password
AUTH_SECRET=at-least-32-random-characters
```

In Vercel, add `ADMIN_PASSWORD`, `STUDENT_PASSWORD`, and `AUTH_SECRET` under **Project Settings → Environment Variables** for each deployment environment, then redeploy. `AUTH_SECRET` must be at least 32 characters. The session cookie is HTTP-only, signed, and expires after 8 hours.

Replace demo passwords with strong, unique passwords before using the portal with real users or data. Student login passwords are stored as password hashes in Supabase.

## Deploy to Vercel

1. Push this folder to your GitHub repository.
2. In Vercel, click **Add New -> Project** and import the repository.
3. Click **Deploy**.
