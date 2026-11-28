import { deleteNote, getUser, setLinkAccess, type LinkAccess } from "@/lib/server/db";
import { closeNoteConnections } from "@/lib/server/collab";
import { json, noteWithAccess } from "@/lib/server/request";

export async function GET(_req: Request, ctx: RouteContext<"/api/notes/[id]">) {
  const r = await noteWithAccess((await ctx.params).id);
  if ("error" in r) return r.error;
  const owner = r.note.owner_id ? getUser(r.note.owner_id) : null;
  return json({
    id: r.note.id,
    title: r.note.title,
    access: r.access,
    linkAccess: r.note.link_access,
    owner: owner ? { name: owner.name, login: owner.login, avatar: owner.avatar_url } : null,
  });
}

const LINK_ACCESS: LinkAccess[] = ["edit", "view", "private"];

export async function PATCH(req: Request, ctx: RouteContext<"/api/notes/[id]">) {
  const r = await noteWithAccess((await ctx.params).id);
  if ("error" in r) return r.error;
  if (r.access !== "owner") return json({ error: "Only the owner can change sharing" }, 403);
  const body = (await req.json().catch(() => ({}))) as { linkAccess?: LinkAccess };
  if (!body.linkAccess || !LINK_ACCESS.includes(body.linkAccess)) return json({ error: "Invalid linkAccess" }, 400);
  setLinkAccess(r.note.id, body.linkAccess);
  closeNoteConnections(r.note.id); // clients reconnect under the new rules
  return json({ ok: true, linkAccess: body.linkAccess });
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/notes/[id]">) {
  const r = await noteWithAccess((await ctx.params).id);
  if ("error" in r) return r.error;
  if (r.access !== "owner") return json({ error: "Only the owner can delete this note" }, 403);
  closeNoteConnections(r.note.id);
  deleteNote(r.note.id);
  return json({ ok: true });
}
