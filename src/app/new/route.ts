import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { createNote } from "@/lib/server/db";
import { currentUser } from "@/lib/server/request";
import { appOrigin } from "@/lib/server/login";
import { ANON_COOKIE, anonCookie, anonIdFor, newAnonSecret } from "@/lib/server/session";

export async function GET(req: Request) {
  const user = await currentUser();
  const id = nanoid(10);
  const res = NextResponse.redirect(new URL(`/n/${id}`, appOrigin(req)), 303);

  if (user) {
    createNote(id, user.id);
  } else {
    // Remember this browser as the creator so it can manage and delete the note.
    let secret = (await cookies()).get(ANON_COOKIE)?.value;
    if (!anonIdFor(secret)) {
      secret = newAnonSecret();
      res.cookies.set(anonCookie(secret));
    }
    createNote(id, null, anonIdFor(secret));
  }
  return res;
}
