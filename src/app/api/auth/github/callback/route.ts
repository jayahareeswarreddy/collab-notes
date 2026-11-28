import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appOrigin, finishLogin, safeNext } from "@/lib/server/login";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const expected = jar.get("cn_oauth_state")?.value;
  const next = safeNext(jar.get("cn_oauth_next")?.value);
  const origin = appOrigin(req);
  const fail = (reason: string) => NextResponse.redirect(new URL(`/?login_error=${encodeURIComponent(reason)}`, origin));

  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return fail("state");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${origin}/api/auth/github/callback`,
    }),
  });
  const token = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!token.access_token) return fail("token");

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "collab-notes",
    },
  });
  if (!userRes.ok) return fail("profile");
  const gh = (await userRes.json()) as { id: number; login: string; name: string | null; avatar_url: string };

  const res = await finishLogin(
    { provider: "github", providerId: String(gh.id), login: gh.login, name: gh.name || gh.login, avatarUrl: gh.avatar_url },
    new URL(next, origin),
  );
  res.cookies.delete("cn_oauth_state");
  res.cookies.delete("cn_oauth_next");
  return res;
}
