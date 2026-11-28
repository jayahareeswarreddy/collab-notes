import { getVersionData } from "@/lib/server/db";
import { json, noteWithAccess } from "@/lib/server/request";

/** Raw Yjs update for one snapshot; the client rebuilds it into a document. */
export async function GET(_req: Request, ctx: RouteContext<"/api/notes/[id]/versions/[vid]">) {
  const { id, vid } = await ctx.params;
  const r = await noteWithAccess(id);
  if ("error" in r) return r.error;
  const data = getVersionData(r.note.id, Number(vid));
  if (!data) return json({ error: "Not found" }, 404);
  return new Response(Buffer.from(data), {
    headers: { "Content-Type": "application/octet-stream", "Cache-Control": "private, no-store" },
  });
}
