"use client";

import React, { useState } from "react";
import pkg from "../../package.json";
import { ACCESS_REQUESTS_STORAGE_KEY, AccessRequest } from "@/lib/types";

export default function LoginForm({
  configured,
  error,
}: {
  configured: boolean;
  error?: string;
}) {
  const [isKidsMode, setIsKidsMode] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqUsername, setReqUsername] = useState("");
  const [reqLevel, setReqLevel] = useState("B1 Intermediate");
  const [reqPassword, setReqPassword] = useState("");
  const [reqMessage, setReqMessage] = useState("");
  const [reqSubmitted, setReqSubmitted] = useState(false);
  const [reqError, setReqError] = useState("");
  const [reqDebug, setReqDebug] = useState(false);
  const [reqDiagnostic, setReqDiagnostic] = useState<unknown>(null);

  async function handleRequestSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reqName.trim() || !reqEmail.trim() || !reqUsername.trim()) return;
    if (reqPassword.length < 8) {
      setReqError("Password must be at least 8 characters long.");
      return;
    }
    setReqError("");
    setReqDiagnostic(null);

    try {
      const res = await fetch("/api/auth/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: reqName.trim(),
          email: reqEmail.trim(),
          desiredUsername: reqUsername.trim(),
          level: reqLevel,
          password: reqPassword,
          message: reqMessage.trim() || undefined,
          debug: reqDebug,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReqError(
          data.error || `Could not send request (server error ${res.status}). Please try again.`
        );
        if (reqDebug) setReqDiagnostic(data.diagnostic ?? { status: res.status, body: data });
        return;
      }
      setReqSubmitted(true);
      setReqName("");
      setReqEmail("");
      setReqUsername("");
      setReqPassword("");
      setReqMessage("");
    } catch {
      setReqError("Could not reach the registration service. Check your connection and try again.");
      if (reqDebug) setReqDiagnostic({ message: "The browser request did not receive an HTTP response." });
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-10">
      <section className="y2k-card w-full space-y-6 rounded-3xl p-8">
        <div className="space-y-2 text-center">
          <div
            className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl ${
              isKidsMode
                ? "bg-gradient-to-br from-amber-200 via-pink-200 to-sky-200"
                : "bg-gradient-to-br from-pink-300 via-purple-200 to-sky-200"
            }`}
          >
            {isKidsMode ? "🌟" : "✨"}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isKidsMode ? "Englishcool Kids Club" : "Englishcool Academy"}
          </h1>
          <p className="text-xs font-medium text-slate-500">by April Fonseca</p>
          <p className="text-sm text-slate-600">
            {isKidsMode
              ? "Hi! Enter your kid username and secret password to start!"
              : "Sign in to open your class portal."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-purple-50/80 p-1">
          <button
            type="button"
            onClick={() => setIsKidsMode(false)}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              !isKidsMode
                ? "bg-white text-purple-800 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Standard Sign in
          </button>
          <button
            type="button"
            onClick={() => setIsKidsMode(true)}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              isKidsMode
                ? "bg-gradient-to-r from-amber-300 to-pink-300 text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            🎈 Kids Sign in
          </button>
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
          <input type="hidden" name="loginMode" value={isKidsMode ? "kids" : "standard"} />
          <div className="space-y-1.5">
            <label htmlFor="username" className="text-sm font-semibold text-slate-700">
              {isKidsMode ? "Kid Username 🧒" : "Username"}
            </label>
            <input
              id="username"
              name="username"
              autoComplete="username"
              required
              maxLength={64}
              placeholder={isKidsMode ? "Your kid username" : ""}
              className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-semibold text-slate-700">
              {isKidsMode ? "Secret Password 🔑" : "Password"}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
              placeholder={isKidsMode ? "Your secret password" : ""}
              className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-purple-300"
            />
          </div>
          <button
            type="submit"
            disabled={!configured}
            className={`w-full rounded-xl px-4 py-2.5 font-bold shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 ${
              isKidsMode
                ? "bg-gradient-to-r from-amber-400 via-pink-400 to-sky-400 text-white"
                : "bg-gradient-to-r from-pink-400 to-purple-500 text-white"
            }`}
          >
            {isKidsMode ? "Let's Go! 🚀" : "Sign in"}
          </button>
        </form>

        <div className="border-t border-purple-100 pt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setShowRequestForm((prev) => !prev);
              setReqSubmitted(false);
            }}
            className="text-sm font-semibold text-purple-700 hover:text-purple-900 hover:underline"
          >
            {showRequestForm
              ? "Back to Sign in"
              : "Want to book a class or don't have a username?"}
          </button>
        </div>

        {showRequestForm && (
          <div className="space-y-4 rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">
                Contact & Request a Username
              </h2>
              <p className="text-xs text-slate-600">
                Send your details to the administrator to open your student account and book a class.
              </p>
            </div>

            {reqSubmitted ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-2">
                <p className="font-semibold">Request sent!</p>
                <p>
                  The administrator has been notified and will review your request shortly.
                </p>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="space-y-3">
                {reqError && (
                  <div className="space-y-2">
                    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                      {reqError}
                    </p>
                    {reqDebug && reqDiagnostic ? (
                      <pre className="max-h-48 overflow-auto rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-700">
                        {JSON.stringify(reqDiagnostic, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Email *</label>
                  <input
                    type="email"
                    required
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Desired Username *</label>
                  <input
                    type="text"
                    required
                    value={reqUsername}
                    onChange={(e) => setReqUsername(e.target.value)}
                    placeholder="e.g. abril_english"
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Password * (min. 8 characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={256}
                    value={reqPassword}
                    onChange={(e) => setReqPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={reqDebug}
                    onChange={(e) => setReqDebug(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Include extended technical details if registration fails
                </label>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">English Level</label>
                  <select
                    value={reqLevel}
                    onChange={(e) => setReqLevel(e.target.value)}
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="A1 Beginner">A1 Beginner</option>
                    <option value="A2 Elementary">A2 Elementary</option>
                    <option value="B1 Intermediate">B1 Intermediate</option>
                    <option value="B2 Upper-Intermediate">B2 Upper-Intermediate</option>
                    <option value="C1 Advanced">C1 Advanced</option>
                    <option value="C2 Proficient">C2 Proficient</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Message / Class Goals
                  </label>
                  <textarea
                    rows={2}
                    value={reqMessage}
                    onChange={(e) => setReqMessage(e.target.value)}
                    placeholder="Tell us what you'd like to practice or when you'd like to book..."
                    className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-purple-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
                >
                  Send Request
                </button>
              </form>
            )}
          </div>
        )}

        <div className="pt-2 text-center text-xs text-slate-400">
          v{pkg.version}
        </div>
      </section>
    </main>
  );
}
