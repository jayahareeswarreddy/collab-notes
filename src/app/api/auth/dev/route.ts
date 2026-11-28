import { NextResponse, connection } from "next/server";
import { appOrigin, finishLogin, safeNext } from "@/lib/server/login";

/**
 * Passwordless login for local development and end-to-end tests.
 * Disabled unless ALLOW_DEV_LOGIN=1 is set explicitly. Never enable it in production.
 */
export async function GET(req: Request) {
  // Decide per request: the env flag must not be baked in at build time.
  await connection();
  if (process.env.ALLOW_DEV_LOGIN !== "1") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const url = new URL(req.url);
  const login = (url.searchParams.get("login") ?? "demo").replace(/[^A-Za-z0-9-]/g, "").slice(0, 39) || "demo";
  return finishLogin(
    { provider: "dev", providerId: login, login, name: login.charAt(0).toUpperCase() + login.slice(1), avatarUrl: null },
    new URL(safeNext(url.searchParams.get("next")), appOrigin(req)),
  );
}
