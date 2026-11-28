import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./session";
import { getNote, NOTE_ID } from "./db";
import { accessFor } from "./access";

export async function currentUser() {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Load a note plus the caller's access to it, or an error response. */
export async function noteWithAccess(id: string) {
  if (!NOTE_ID.test(id)) return { error: json({ error: "Not found" }, 404) } as const;
  const note = getNote(id);
  if (!note) return { error: json({ error: "Not found" }, 404) } as const;
  const user = await currentUser();
  const access = accessFor(note, user);
  if (access === "none") {
    return { error: json({ error: user ? "Forbidden" : "Sign in required" }, user ? 403 : 401) } as const;
  }
  return { note, user, access } as const;
}

export const authProviders = () => ({
  github: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  dev: process.env.ALLOW_DEV_LOGIN === "1",
});
