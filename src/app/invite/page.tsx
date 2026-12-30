import Link from "next/link";
import { findUserByInviteToken } from "@/lib/userStore";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  length: "Password must be at least 8 characters long.",
  mismatch: "Passwords do not match.",
  expired: "This invitation link is invalid or has already been used.",
  invalid: "Invalid invitation request.",
};

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const params = await searchParams;
  const token = params.token ?? "";
  const errorMessage = params.error ? ERROR_MESSAGES[params.error] : undefined;
  const invitedUser = token ? await findUserByInviteToken(token) : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <section className="y2k-card w-full space-y-6 rounded-3xl p-8">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-200 via-purple-200 to-pink-200 text-2xl">
            ✨
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Set Your Password</h1>
          <p className="text-sm font-semibold text-slate-700">Englishcool Academy</p>
          <p className="text-xs font-medium text-slate-500">by April Fonseca</p>
        </div>

        {errorMessage && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {errorMessage}
          </p>
        )}

        {!invitedUser ? (
          <div className="space-y-4 text-center">
            <p className="text-sm text-slate-600">
              This invitation link is invalid or has already been used.
            </p>
            <Link
              href="/"
              className="inline-block rounded-xl bg-gradient-to-r from-pink-400 to-purple-500 px-4 py-2.5 text-sm font-bold text-white"
            >
              Go to Sign in
            </Link>
          </div>
        ) : (
          <form action="/api/auth/set-password" method="post" className="space-y-4">
            <input type="hidden" name="token" value={token} />
            <div className="rounded-xl border border-purple-100 bg-purple-50/70 p-3 text-xs text-slate-700">
              Welcome, <span className="font-semibold">{invitedUser.name}</span>! Your username is{" "}
              <span className="font-bold text-purple-800">{invitedUser.username}</span>.
            </div>
            <div className="space-y-1.5">
              <label htmlFor="password" className="text-sm font-semibold text-slate-700">
                New Password (min. 8 characters)
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={256}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700">
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                required
                minLength={8}
                maxLength={256}
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-purple-500 px-4 py-2.5 font-bold text-white shadow-sm transition hover:brightness-105"
            >
              Save Password & Sign in
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
