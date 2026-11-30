import { listNotesForAnon, listNotesForUser, missingNotes, NOTE_ID } from "@/lib/server/db";
import { currentActor, json } from "@/lib/server/request";

/**
 * Notes you own or have opened (signed in), plus notes this browser created signed out.
 * `?check=id1,id2` also returns which of those IDs are gone (deleted or empty), so the
 * browser can drop them from its "recent notes" list instead of linking to a 404.
 */
export async function GET(req: Request) {
  const { user, anonId } = await currentActor();
  const rows = [...(user ? listNotesForUser(user.id) : []), ...(anonId ? listNotesForAnon(anonId) : [])];
  const seen = new Set<string>();
  const notes = rows
    .filter((n) => !seen.has(n.id) && seen.add(n.id))
    .map((n) => ({ id: n.id, title: n.title, linkAccess: n.link_access, updatedAt: n.updated_at, owned: !!n.owned }));

  const check = (new URL(req.url).searchParams.get("check") ?? "")
    .split(",")
    .filter((id) => NOTE_ID.test(id))
    .slice(0, 100);
  return json({ notes, missing: missingNotes(check) });
}
