import { listVersions } from "@/lib/server/db";
import { json, noteWithAccess } from "@/lib/server/request";

export async function GET(_req: Request, ctx: RouteContext<"/api/notes/[id]/versions">) {
  const r = await noteWithAccess((await ctx.params).id);
  if ("error" in r) return r.error;
  const versions = listVersions(r.note.id).map((v) => ({
    id: v.id,
    createdAt: v.created_at,
    label: v.label,
    author: v.author,
    auto: !!v.auto,
  }));
  return json({ versions });
}
