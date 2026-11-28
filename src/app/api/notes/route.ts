import { listNotesForAnon, listNotesForUser } from "@/lib/server/db";
import { currentActor, json } from "@/lib/server/request";

/** Notes you own or have opened (signed in), plus notes this browser created signed out. */
export async function GET() {
  const { user, anonId } = await currentActor();
  const rows = [...(user ? listNotesForUser(user.id) : []), ...(anonId ? listNotesForAnon(anonId) : [])];
  const seen = new Set<string>();
  const notes = rows
    .filter((n) => !seen.has(n.id) && seen.add(n.id))
    .map((n) => ({ id: n.id, title: n.title, linkAccess: n.link_access, updatedAt: n.updated_at, owned: !!n.owned }));
  return json({ notes });
}
