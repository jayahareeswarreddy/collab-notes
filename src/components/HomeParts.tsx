"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMe } from "@/lib/me";
import { forgetNote, loadRecent } from "@/lib/recent";
import { timeAgo } from "@/lib/time";
import UserMenu from "./UserMenu";
import { Icon } from "./Icon";

type Row = { id: string; title: string; at: number; owned: boolean; linkAccess?: "edit" | "view" | "private" };

export function HomeUser() {
  const me = useMe();
  return <UserMenu me={me} next="/" />;
}

/** Notes you own or opened (from the server), merged with notes opened in this browser. */
export function NotesList() {
  const [server, setServer] = useState<Row[] | null>(null);
  const [local, setLocal] = useState(loadRecent);

  useEffect(() => {
    let alive = true;
    // Also ask which locally remembered notes are gone, so we never link to a 404.
    const check = loadRecent().map((n) => n.id).join(",");
    fetch(`/api/notes?check=${encodeURIComponent(check)}`)
      .then((r) => r.json())
      .then((d: { notes: { id: string; title: string; updatedAt: number; owned: boolean; linkAccess: Row["linkAccess"] }[]; missing?: string[] }) => {
        if (!alive) return;
        if (d.missing?.length) {
          d.missing.forEach(forgetNote);
          setLocal(loadRecent());
        }
        setServer(d.notes.map((n) => ({ id: n.id, title: n.title, at: n.updatedAt, owned: n.owned, linkAccess: n.linkAccess })));
      })
      .catch(() => alive && setServer([]));
    return () => {
      alive = false;
    };
  }, []);

  const [error, setError] = useState<string | null>(null);

  function hide(id: string) {
    forgetNote(id);
    setLocal(loadRecent());
    setServer((s) => s?.filter((x) => x.id !== id) ?? null);
  }

  async function remove(n: Row) {
    if (!window.confirm(`Delete "${n.title || "Untitled"}" for everyone? This can't be undone.`)) return;
    setError(null);
    const res = await fetch(`/api/notes/${n.id}`, { method: "DELETE" });
    if (res.ok || res.status === 404) hide(n.id);
    else setError("Couldn't delete that note. Try again.");
  }

  const rows = new Map<string, Row>();
  if (server === null) return null; // wait for the check so stale links never flash up
  for (const n of local) rows.set(n.id, { id: n.id, title: n.title, at: n.visitedAt, owned: false });
  for (const n of server ?? []) rows.set(n.id, { ...n, at: Math.max(n.at, rows.get(n.id)?.at ?? 0) });
  const list = [...rows.values()].sort((a, b) => b.at - a.at);

  if (!list.length) return null;

  return (
    <section aria-labelledby="your-notes" className="pb-12">
      <h2 id="your-notes" className="mb-3 text-sm font-semibold text-muted">
        Your notes
      </h2>
      {error && <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
        {list.slice(0, 30).map((n) => (
          <li key={n.id} className="group flex items-center">
            <Link href={`/n/${n.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-hover">
              <Icon name={n.linkAccess === "private" ? "lock" : n.linkAccess === "view" ? "eye" : "file"} className="shrink-0 text-muted" />
              <span className={`truncate ${n.title ? "font-medium" : "text-muted"}`}>{n.title || "Untitled"}</span>
              {n.owned && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">Owner</span>}
              <span className="ml-auto shrink-0 text-xs text-muted">{timeAgo(n.at)}</span>
            </Link>
            {n.owned ? (
              <button
                onClick={() => remove(n)}
                aria-label={`Delete ${n.title || "Untitled"}`}
                title="Delete note"
                className="mr-2 grid size-8 place-items-center rounded-md text-muted hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
              >
                <Icon name="trash" size={15} />
              </button>
            ) : (
              <button
                onClick={() => hide(n.id)}
                aria-label={`Remove ${n.title || "Untitled"} from this list`}
                title="Remove from list (doesn't delete the note)"
                className="mr-2 grid size-8 place-items-center rounded-md text-muted hover:bg-hover"
              >
                <Icon name="close" size={14} />
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
