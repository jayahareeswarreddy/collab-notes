import { NextResponse } from "next/server";
import { appOrigin, safeNext } from "@/lib/server/login";

export async function GET(req: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) return NextResponse.json({ error: "GitHub sign-in is not configured" }, { status: 501 });

  const state = crypto.randomUUID();
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${appOrigin(req)}/api/auth/github/callback`);
  url.searchParams.set("scope", "read:user");
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url);
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 };
  res.cookies.set("cn_oauth_state", state, cookie);
  res.cookies.set("cn_oauth_next", next, cookie);
  return res;
}
