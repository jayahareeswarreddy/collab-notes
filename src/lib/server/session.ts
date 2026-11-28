import { SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "cn_session";

/**
 * Signed-out browsers get a random secret in an httpOnly cookie. Notes they
 * create store only its hash, so the database can't be used to impersonate them.
 */
export const ANON_COOKIE = "cn_anon";
export const newAnonSecret = () => randomBytes(24).toString("base64url");
export const anonIdFor = (secret: string | null | undefined) =>
  secret && /^[\w-]{20,64}$/.test(secret) ? createHash("sha256").update(secret).digest("hex") : null;
export const anonCookie = (secret: string) => ({
  name: ANON_COOKIE,
  value: secret,
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365 * 2,
});
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export type Session = { id: string; login: string; name: string; avatar: string | null };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set in production");
    return new TextEncoder().encode("dev-only-insecure-secret-change-me");
  }
  return new TextEncoder().encode(s);
}

export async function createSessionToken(s: Session) {
  return new SignJWT({ login: s.login, name: s.name, avatar: s.avatar })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function verifySessionToken(token: string | undefined | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    return {
      id: payload.sub,
      login: String(payload.login ?? ""),
      name: String(payload.name ?? payload.login ?? ""),
      avatar: (payload.avatar as string | null) ?? null,
    };
  } catch {
    return null;
  }
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  };
}

/** Read the session from a raw Cookie header (used by the WebSocket server). */
export function readCookie(header: string | null, name: string) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}
