import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { isSupabaseConfigured, userStoreSupabase } from "./supabase";

export interface StoredUser {
  username: string;
  email: string;
  name: string;
  studentId?: string;
  inviteToken?: string;
  passwordHash?: string;
  lastLoginAt?: string;
  lastFailedLoginAt?: string;
  failedLoginCount?: number;
  createdAt: string;
}

const PRIMARY_STORE_PATH = path.join(process.cwd(), ".data", "users.json");
const FALLBACK_STORE_PATH = "/tmp/glowspeak-users.json";

export class UsernameTakenError extends Error {
  constructor() {
    super("That username is already taken. Please choose another one.");
    this.name = "UsernameTakenError";
  }
}

async function readStore(): Promise<StoredUser[]> {
  if (isSupabaseConfigured) {
    if (!userStoreSupabase) {
      throw new Error(
        "Set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY to use database student accounts."
      );
    }
    const { data, error } = await userStoreSupabase
      .from("app_users")
      .select(
        "username, email, name, password_hash, invite_token, last_login_at, last_failed_login_at, failed_login_count, created_at"
      );
    if (error) throw new Error(`Could not read student accounts from Supabase: ${error.message}`);
    return (data ?? []).map((row) => ({
      username: row.username,
      email: row.email,
      name: row.name,
      passwordHash: row.password_hash ?? undefined,
      inviteToken: row.invite_token ?? undefined,
      lastLoginAt: row.last_login_at ?? undefined,
      lastFailedLoginAt: row.last_failed_login_at ?? undefined,
      failedLoginCount: row.failed_login_count ?? 0,
      createdAt: row.created_at ?? new Date().toISOString(),
    }));
  }

  for (const filePath of [PRIMARY_STORE_PATH, FALLBACK_STORE_PATH]) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as StoredUser[];
    } catch {
      // try next path
    }
  }
  return [];
}

async function writeStore(users: StoredUser[]): Promise<void> {
  if (isSupabaseConfigured) {
    if (!userStoreSupabase) {
      throw new Error(
        "Set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY to use database student accounts."
      );
    }
    if (users.length === 0) return;
    const rows = users.map((u) => ({
      username: u.username,
      email: u.email,
      name: u.name,
      password_hash: u.passwordHash ?? null,
      invite_token: u.inviteToken ?? null,
      last_login_at: u.lastLoginAt ?? null,
      last_failed_login_at: u.lastFailedLoginAt ?? null,
      failed_login_count: u.failedLoginCount ?? 0,
      created_at: u.createdAt,
    }));
    const { error } = await userStoreSupabase
      .from("app_users")
      .upsert(rows, { onConflict: "username" });
    if (error) throw new Error(`Could not save student accounts to Supabase: ${error.message}`);
    return;
  }

  const payload = JSON.stringify(users, null, 2);
  try {
    await fs.mkdir(path.dirname(PRIMARY_STORE_PATH), { recursive: true });
    await fs.writeFile(PRIMARY_STORE_PATH, payload, "utf8");
    return;
  } catch {
    // fallback to /tmp on read-only filesystems (e.g. serverless)
  }
  await fs.writeFile(FALLBACK_STORE_PATH, payload, "utf8");
}

async function insertNewUser(user: StoredUser): Promise<void> {
  if (isSupabaseConfigured) {
    if (!userStoreSupabase) {
      throw new Error(
        "Set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY to use database student accounts."
      );
    }
    const { error } = await userStoreSupabase.from("app_users").insert({
      username: user.username,
      email: user.email,
      name: user.name,
      password_hash: user.passwordHash ?? null,
      invite_token: user.inviteToken ?? null,
      last_login_at: user.lastLoginAt ?? null,
      last_failed_login_at: user.lastFailedLoginAt ?? null,
      failed_login_count: user.failedLoginCount ?? 0,
      created_at: user.createdAt,
    });
    if (error?.code === "23505") throw new UsernameTakenError();
    if (error) throw new Error(`Could not create student account in Supabase: ${error.message}`);
    return;
  }

  const users = await readStore();
  if (users.some((existing) => existing.username.toLowerCase() === user.username.toLowerCase())) {
    throw new UsernameTakenError();
  }
  await writeStore([...users, user]);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

export async function createOrRefreshInvite(input: {
  username: string;
  email: string;
  name: string;
  studentId?: string;
}): Promise<StoredUser> {
  const users = await readStore();
  const normalizedUsername = input.username.trim().toLowerCase();
  if (users.some((user) => user.username.toLowerCase() === normalizedUsername)) {
    throw new UsernameTakenError();
  }
  const inviteToken = randomBytes(24).toString("hex");

  const record: StoredUser = {
    username: normalizedUsername,
    email: input.email.trim(),
    name: input.name.trim(),
    studentId: input.studentId,
    inviteToken,
    createdAt: new Date().toISOString(),
  };

  await insertNewUser(record);
  return record;
}

export async function findUserByInviteToken(token: string): Promise<StoredUser | null> {
  if (!token) return null;
  const users = await readStore();
  return users.find((u) => u.inviteToken === token) ?? null;
}

export async function setUserPasswordByToken(
  token: string,
  password: string
): Promise<StoredUser | null> {
  if (!token || password.length < 8) return null;
  const users = await readStore();
  const idx = users.findIndex((u) => u.inviteToken === token);
  if (idx < 0) return null;

  users[idx] = {
    ...users[idx],
    passwordHash: hashPassword(password),
    inviteToken: undefined,
  };
  await writeStore(users);
  return users[idx];
}

export type StoredAuthResult =
  | { ok: true; user: StoredUser }
  | { ok: false; reason: "user_not_found" | "no_password" | "wrong_password" };

export async function authenticateStoredUserDetailed(
  username: string,
  password: string
): Promise<StoredAuthResult> {
  const normalized = username.trim().toLowerCase();
  if (!normalized || normalized === "admin" || normalized === "abril") {
    return { ok: false, reason: "user_not_found" };
  }
  const users = await readStore();
  const idx = users.findIndex((u) => u.username === normalized);
  if (idx < 0) return { ok: false, reason: "user_not_found" };
  const user = users[idx];
  if (!user.passwordHash) return { ok: false, reason: "no_password" };

  if (!verifyPassword(password, user.passwordHash)) {
    users[idx] = {
      ...user,
      lastFailedLoginAt: new Date().toISOString(),
      failedLoginCount: (user.failedLoginCount ?? 0) + 1,
    };
    await writeStore(users);
    return { ok: false, reason: "wrong_password" };
  }

  users[idx] = {
    ...user,
    lastLoginAt: new Date().toISOString(),
  };
  await writeStore(users);
  return { ok: true, user: users[idx] };
}

export async function authenticateStoredUser(
  username: string,
  password: string
): Promise<StoredUser | null> {
  const result = await authenticateStoredUserDetailed(username, password);
  return result.ok ? result.user : null;
}

export async function listStoredUsers() {
  const users = await readStore();
  return users.map((u) => ({
    username: u.username,
    email: u.email,
    name: u.name,
    hasPassword: Boolean(u.passwordHash),
    lastLoginAt: u.lastLoginAt,
    lastFailedLoginAt: u.lastFailedLoginAt,
    failedLoginCount: u.failedLoginCount ?? 0,
    createdAt: u.createdAt,
  }));
}

export async function adminResetUserPassword(input: {
  username?: string;
  email: string;
  name: string;
  newPassword: string;
}): Promise<StoredUser | null> {
  if (input.newPassword.length < 8) return null;
  const users = await readStore();
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername =
    input.username?.trim().toLowerCase() ||
    normalizedEmail.split("@")[0].replace(/[^a-z0-9_-]/g, "") ||
    `student_${Date.now()}`;

  if (normalizedUsername === "admin" || normalizedUsername === "abril") {
    return null;
  }

  const idx = users.findIndex(
    (u) => u.username === normalizedUsername || u.email.toLowerCase() === normalizedEmail
  );

  const updated: StoredUser = {
    username: idx >= 0 ? users[idx].username : normalizedUsername,
    email: input.email.trim(),
    name: input.name.trim(),
    passwordHash: hashPassword(input.newPassword),
    inviteToken: undefined,
    failedLoginCount: 0,
    lastLoginAt: idx >= 0 ? users[idx].lastLoginAt : undefined,
    lastFailedLoginAt: idx >= 0 ? users[idx].lastFailedLoginAt : undefined,
    createdAt: idx >= 0 ? users[idx].createdAt : new Date().toISOString(),
  };

  if (idx >= 0) {
    users[idx] = updated;
  } else {
    users.push(updated);
  }
  await writeStore(users);
  return updated;
}

export interface ServerAccessRequest {
  id: string;
  name: string;
  email: string;
  desiredUsername: string;
  level: string;
  passwordHash?: string;
  message?: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
}

const PRIMARY_REQUESTS_PATH = path.join(process.cwd(), ".data", "requests.json");
const FALLBACK_REQUESTS_PATH = "/tmp/glowspeak-requests.json";

async function readRequests(): Promise<ServerAccessRequest[]> {
  if (isSupabaseConfigured) {
    if (!userStoreSupabase) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY is missing for Supabase registration storage."
      );
    }
    const { data, error } = await userStoreSupabase
      .from("access_requests")
      .select("id, name, email, desired_username, level, password_hash, message, status, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Could not read access_requests: ${error.message}`);
    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      desiredUsername: row.desired_username,
      level: row.level,
      passwordHash: row.password_hash,
      message: row.message ?? undefined,
      status: row.status,
      createdAt: row.created_at,
    }));
  }

  for (const filePath of [PRIMARY_REQUESTS_PATH, FALLBACK_REQUESTS_PATH]) {
    try {
      const raw = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ServerAccessRequest[];
    } catch {
      // try next path
    }
  }
  return [];
}

async function writeRequests(requests: ServerAccessRequest[]): Promise<void> {
  if (isSupabaseConfigured) {
    if (!userStoreSupabase) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY is missing for Supabase registration storage."
      );
    }
    const { error } = await userStoreSupabase.from("access_requests").upsert(
      requests.map((request) => ({
        id: request.id,
        name: request.name,
        email: request.email,
        desired_username: request.desiredUsername,
        level: request.level,
        password_hash: request.passwordHash ?? null,
        message: request.message ?? null,
        status: request.status,
        created_at: request.createdAt,
      })),
      { onConflict: "id" }
    );
    if (error) throw new Error(`Could not save access_requests: ${error.message}`);
    return;
  }

  const payload = JSON.stringify(requests, null, 2);
  try {
    await fs.mkdir(path.dirname(PRIMARY_REQUESTS_PATH), { recursive: true });
    await fs.writeFile(PRIMARY_REQUESTS_PATH, payload, "utf8");
    return;
  } catch {
    // fallback to /tmp on read-only filesystems
  }
  await fs.writeFile(FALLBACK_REQUESTS_PATH, payload, "utf8");
}

export async function createServerAccessRequest(input: {
  name: string;
  email: string;
  desiredUsername: string;
  level: string;
  password: string;
  message?: string;
}): Promise<ServerAccessRequest> {
  const normalizedUsername = input.desiredUsername.trim().toLowerCase();
  const users = await readStore();
  if (users.some((user) => user.username.toLowerCase() === normalizedUsername)) {
    throw new UsernameTakenError();
  }
  const requests = await readRequests();
  if (
    requests.some(
      (request) =>
        request.status === "pending" &&
        request.desiredUsername.toLowerCase() === normalizedUsername
    )
  ) {
    throw new UsernameTakenError();
  }
  const record: ServerAccessRequest = {
    id: `req-${randomBytes(12).toString("hex")}`,
    name: input.name.trim(),
    email: input.email.trim(),
    desiredUsername: normalizedUsername,
    level: input.level.trim() || "B1 Intermediate",
    passwordHash: hashPassword(input.password),
    message: input.message?.trim() || undefined,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  if (isSupabaseConfigured) {
    if (!userStoreSupabase) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY is missing for Supabase registration storage."
      );
    }
    const { error } = await userStoreSupabase.from("access_requests").insert({
      id: record.id,
      name: record.name,
      email: record.email,
      desired_username: record.desiredUsername,
      level: record.level,
      password_hash: record.passwordHash,
      message: record.message ?? null,
      status: record.status,
      created_at: record.createdAt,
    });
    if (error?.code === "23505") throw new UsernameTakenError();
    if (error) throw new Error(`Could not create access request: ${error.message}`);
  } else {
    await writeRequests([record, ...requests]);
  }
  return record;
}

export async function listServerAccessRequests(): Promise<ServerAccessRequest[]> {
  return readRequests();
}

export async function decideServerAccessRequest(
  id: string,
  decision: "accepted" | "rejected"
): Promise<{ request: ServerAccessRequest; invitedUser?: StoredUser } | null> {
  const requests = await readRequests();
  const idx = requests.findIndex((r) => r.id === id);
  if (idx < 0) return null;

  if (decision === "accepted") {
    const normalizedUsername = requests[idx].desiredUsername.trim().toLowerCase();
    const users = await readStore();
    if (users.some((user) => user.username.toLowerCase() === normalizedUsername)) {
      throw new UsernameTakenError();
    }
  }

  const pending = requests[idx];
  let invitedUser: StoredUser | undefined;
  if (decision === "accepted") {
    if (pending.passwordHash) {
      invitedUser = {
        username: pending.desiredUsername.trim().toLowerCase(),
        email: pending.email,
        name: pending.name,
        passwordHash: pending.passwordHash,
        createdAt: new Date().toISOString(),
      };
      await insertNewUser(invitedUser);
    } else {
      invitedUser = await createOrRefreshInvite({
        username: pending.desiredUsername,
        email: pending.email,
        name: pending.name,
      });
    }
  }

  const updated: ServerAccessRequest = { ...pending, status: decision };
  requests[idx] = updated;
  await writeRequests(requests);
  return { request: updated, invitedUser };
}
