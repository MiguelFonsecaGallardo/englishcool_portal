import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { Role } from "./types";
import { authenticateStoredUserDetailed } from "./userStore";

const SESSION_COOKIE = "glowspeak_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export interface AuthenticatedSession {
  username: string;
  role: Role;
  portalMode?: "standard" | "kids";
  expiresAt: number;
}

function getSecret() {
  return process.env.AUTH_SECRET;
}

export function isAuthConfigured() {
  const secret = getSecret();
  return Boolean(
    process.env.ADMIN_PASSWORD &&
      process.env.STUDENT_PASSWORD &&
      secret &&
      secret.length >= 32
  );
}

function safeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export type AuthCredentialsResult =
  | { ok: true; session: AuthenticatedSession }
  | { ok: false; reason: "user_not_found" | "no_password" | "wrong_password" };

export async function authenticateCredentialsDetailed(
  username: string,
  password: string
): Promise<AuthCredentialsResult> {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const studentPassword = process.env.STUDENT_PASSWORD;
  if (!adminPassword || !studentPassword || !isAuthConfigured()) {
    return { ok: false, reason: "user_not_found" };
  }

  const isAdmin = username === "admin";
  const isAbril = username === "abril";

  if (isAdmin || isAbril) {
    const expectedPassword = isAdmin ? adminPassword : studentPassword;
    if (!safeEqual(password, expectedPassword)) {
      return { ok: false, reason: "wrong_password" };
    }
    return {
      ok: true,
      session: {
        username: isAdmin ? "admin" : "abril",
        role: isAdmin ? "teacher" : "student",
        expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000,
      },
    };
  }

  const storedResult = await authenticateStoredUserDetailed(username, password);
  if (!storedResult.ok) return storedResult;

  return {
    ok: true,
    session: {
      username: storedResult.user.username,
      role: "student",
      expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000,
    },
  };
}

export async function authenticateCredentials(username: string, password: string) {
  const result = await authenticateCredentialsDetailed(username, password);
  return result.ok ? result.session : null;
}

export function createSessionToken(session: AuthenticatedSession) {
  const secret = getSecret();
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must contain at least 32 characters.");
  }

  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export async function getCurrentSession(): Promise<AuthenticatedSession | null> {
  const secret = getSecret();
  if (!secret || secret.length < 32) return null;

  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;

  const expectedSignature = createHmac("sha256", secret).update(payload).digest("base64url");
  if (!safeEqual(signature, expectedSignature)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as AuthenticatedSession;
    const validIdentity =
      (session.username === "admin" && session.role === "teacher") ||
      (Boolean(session.username) && session.role === "student");

    if (!validIdentity || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

export const sessionCookieName = SESSION_COOKIE;
export const sessionDurationSeconds = SESSION_DURATION_SECONDS;
