import { NextResponse } from "next/server";
import { googleAuthUrl, googleOn } from "@/lib/academy/google";
import { randomToken } from "@/lib/security";
import { SITE_URL } from "@/lib/site";

const safeNext = (s: string) => (/^\/academy(\/[A-Za-z0-9/_?=&.-]*)?$/.test(s) ? s : "/academy/dashboard");

export async function GET(req: Request) {
  if (!googleOn()) return NextResponse.redirect(`${SITE_URL}/academy/sign-in`);
  const next = safeNext(new URL(req.url).searchParams.get("next") ?? "");
  const state = randomToken(16);
  const nonce = randomToken(16);
  const res = NextResponse.redirect(googleAuthUrl(state, nonce));
  res.cookies.set("tvgh_google", JSON.stringify({ state, nonce, next }), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/academy/google", maxAge: 600 });
  return res;
}
