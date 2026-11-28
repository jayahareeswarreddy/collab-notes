import { listNotesForUser } from "@/lib/server/db";
import { currentUser, json } from "@/lib/server/request";

export async function GET() {
  const user = await currentUser();
  if (!user) return json({ notes: [] });
  const notes = listNotesForUser(user.id).map((n) => ({
    id: n.id,
    title: n.title,
    linkAccess: n.link_access,
    updatedAt: n.updated_at,
    owned: !!n.owned,
  }));
  return json({ notes });
}
