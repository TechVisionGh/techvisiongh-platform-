import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { randomToken, rateLimit, safeEqual } from "@/lib/security";
import { SITE_URL } from "@/lib/site";
import { googleOn, googleProfile } from "@/lib/academy/google";

const fail = (why: string) => NextResponse.redirect(`${SITE_URL}/academy/sign-in?google=${why}`);

export async function GET(req: Request) {
  if (!googleOn()) return fail("off");
  if (!(await rateLimit("academy-google", 20, 900))) return fail("busy");
  const url = new URL(req.url);
  const jar = await cookies();
  let saved: { state?: string; nonce?: string; next?: string } = {};
  try { saved = JSON.parse(jar.get("tvgh_google")?.value ?? "{}"); } catch { /* bad cookie */ }
  jar.delete({ name: "tvgh_google", path: "/api/academy/google" });
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (url.searchParams.get("error")) return fail("cancelled");
  if (!saved.state || !saved.nonce || !state || !safeEqual(state, saved.state) || !code) return fail("expired");
  const g = await googleProfile(code, saved.nonce);
  if (!g) return fail("failed");
  let user = await db.user.findUnique({ where: { googleSub: g.sub } });
  if (!user) {
    const byEmail = await db.user.findUnique({ where: { email: g.email } });
    if (byEmail && byEmail.role !== "LEARNER") return fail("staff");
    user = byEmail
      ? await db.user.update({ where: { id: byEmail.id }, data: { googleSub: g.sub, emailVerifiedAt: byEmail.emailVerifiedAt ?? new Date() } })
      : await db.user.create({ data: { name: g.name, email: g.email, googleSub: g.sub, role: "LEARNER", mfaMethod: "email", emailVerifiedAt: new Date(), passwordHash: await hashPassword(randomToken(24)) } });
    await audit(user.id, byEmail ? "academy.google_linked" : "academy.join_google", "user", user.id);
  }
  if (user.role !== "LEARNER") return fail("staff");
  await createSession(user.id, true);
  await audit(user.id, "academy.login_google", "user", user.id);
  const next = saved.next && /^\/academy(\/[A-Za-z0-9/_?=&.-]*)?$/.test(saved.next) ? saved.next : "/academy/dashboard";
  return NextResponse.redirect(`${SITE_URL}${next}`);
}
