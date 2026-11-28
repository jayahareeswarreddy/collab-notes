import { NextResponse } from "next/server";
import { upsertUser } from "./db";
import { createSessionToken, sessionCookie } from "./session";

export async function finishLogin(
  profile: { provider: string; providerId: string; login: string; name: string; avatarUrl: string | null },
  redirectTo: URL,
) {
  const user = upsertUser(profile);
  const token = await createSessionToken({ id: user.id, login: user.login, name: user.name, avatar: user.avatar_url });
  const res = NextResponse.redirect(redirectTo);
  res.cookies.set(sessionCookie(token));
  return res;
}

/** Only allow same-site relative redirects after login. */
export function safeNext(next: string | null | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}

export function appOrigin(req: Request) {
  // Behind a proxy the request URL is internal; prefer the configured public URL.
  // RENDER_EXTERNAL_URL is set automatically on Render.
  return process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || new URL(req.url).origin;
}
