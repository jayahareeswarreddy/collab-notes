import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ANON_COOKIE, SESSION_COOKIE, anonIdFor, verifySessionToken } from "./session";
import { getNote, NOTE_ID } from "./db";
import { accessFor, type Actor } from "./access";

export async function currentUser() {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

/** The signed-in user (if any) plus this browser's anonymous identity (if any). */
export async function currentActor(): Promise<Actor> {
  const jar = await cookies();
  return {
    user: await verifySessionToken(jar.get(SESSION_COOKIE)?.value),
    anonId: anonIdFor(jar.get(ANON_COOKIE)?.value),
  };
}

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Load a note plus the caller's access to it, or an error response. */
export async function noteWithAccess(id: string) {
  if (!NOTE_ID.test(id)) return { error: json({ error: "Not found" }, 404) } as const;
  const note = getNote(id);
  if (!note) return { error: json({ error: "Not found" }, 404) } as const;
  const actor = await currentActor();
  const access = accessFor(note, actor);
  if (access === "none") {
    return { error: json({ error: actor.user ? "Forbidden" : "Sign in required" }, actor.user ? 403 : 401) } as const;
  }
  return { note, user: actor.user, access } as const;
}

export const authProviders = () => ({
  github: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
  dev: process.env.ALLOW_DEV_LOGIN === "1",
});
