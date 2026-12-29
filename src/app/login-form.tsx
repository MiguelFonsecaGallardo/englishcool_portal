"use client";

export default function LoginForm({
  configured,
  error,
}: {
  configured: boolean;
  error?: string;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <section className="y2k-card w-full space-y-6 rounded-3xl p-8">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-300 via-purple-200 to-sky-200 text-2xl">
            ✨
          </div>
          <h1 className="text-2xl font-bold tracking-tight">GlowSpeak English Academy</h1>
          <p className="text-sm text-slate-600">Sign in to open your class portal.</p>
        </div>

        {!configured && (
          <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Authentication is not configured. Set ADMIN_PASSWORD, STUDENT_PASSWORD, and AUTH_SECRET
            in the deployment environment. AUTH_SECRET must contain at least 32 characters.
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </p>
        )}

        <form action="/api/auth/login" method="post" className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="username" className="text-sm font-semibold text-slate-700">
              Username
            </label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              required
              maxLength={64}
              className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-semibold text-slate-700">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
              className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300"
            />
          </div>
          <button
            type="submit"
            disabled={!configured}
            className="w-full rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2.5 font-bold text-white shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Sign in
          </button>
        </form>
      </section>
    </main>
  );
}
