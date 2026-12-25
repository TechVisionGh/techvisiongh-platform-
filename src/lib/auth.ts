import "server-only";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { db } from "./db";
import { randomToken, sha256 } from "./security";

export const SESSION_COOKIE = "tvgh_session";
const SESSION_HOURS = 12;
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export function passwordProblems(password: string) {
  const problems: string[] = [];
  if (password.length < 12) problems.push("Use at least 12 characters.");
  if (password.length > 200) problems.push("Use at most 200 characters.");
  return problems;
}

// A real hash of a random string, so failed lookups take as long as real checks.
let dummyHash: string | null = null;
function getDummyHash() {
  dummyHash ??= bcrypt.hashSync(randomToken(), 12);
  return dummyHash;
}

export async function verifyLogin(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!user) {
    await bcrypt.compare(password, getDummyHash());
    return { ok: false as const, reason: "invalid" as const };
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) return { ok: false as const, reason: "locked" as const };
  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const failed = user.failedLogins + 1;
    await db.user.update({
      where: { id: user.id },
      data: failed >= MAX_FAILED
        ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) }
        : { failedLogins: failed },
    });
    return { ok: false as const, reason: "invalid" as const };
  }
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
  return { ok: true as const, user };
}

export async function createSession(userId: string, mfaPassed: boolean) {
  const token = randomToken();
  const h = await headers();
  const session = await db.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      mfaPassed,
      expiresAt: new Date(Date.now() + SESSION_HOURS * 3600000),
      userAgent: (h.get("user-agent") ?? "").slice(0, 255),
    },
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return session;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(SESSION_COOKIE);
}

export const getSession = cache(async () => {
  await (await import("./stored-keys")).ensureKeysLoaded();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  return session;
});

const STAFF: Role[] = ["ADMIN", "EDITOR"];

export function isStaff(role: Role) {
  return STAFF.includes(role);
}

/** Staff page or action guard. Staff must complete multi-factor sign-in. */
export async function requireStaff(roles: Role[] = STAFF) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  if (!roles.includes(session.user.role)) redirect("/admin/login?denied=1");
  if (!session.user.mfaEnabled) redirect("/admin/mfa/setup");
  if (!session.mfaPassed) redirect("/admin/mfa");
  return session;
}

export async function requireAdmin() {
  return requireStaff(["ADMIN"]);
}

export async function requireClient() {
  const session = await getSession();
  if (!session || session.user.role !== "CLIENT") redirect("/portal/login");
  return session;
}

/** True when a signed-in staff member may preview unpublished content. */
export async function canPreview() {
  const s = await getSession();
  return !!s && isStaff(s.user.role) && s.mfaPassed;
}
