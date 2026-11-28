"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Me } from "@/lib/me";
import { signInUrl } from "@/lib/me";
import { forgetNote } from "@/lib/recent";
import { Icon, type IconName } from "./Icon";

export type NoteMeta = {
  id: string;
  title: string;
  access: "owner" | "edit" | "view";
  linkAccess: "edit" | "view" | "private";
  owner: { name: string; login: string; avatar: string | null } | null;
};

const OPTIONS: { value: NoteMeta["linkAccess"]; icon: IconName; title: string; hint: string }[] = [
  { value: "edit", icon: "edit", title: "Anyone with the link can edit", hint: "Good for working sessions" },
  { value: "view", icon: "eye", title: "Anyone with the link can view", hint: "Read-only; only you can edit" },
  { value: "private", icon: "lock", title: "Private", hint: "Only you can open this note" },
];

export default function ShareDialog({ meta, me, onChange, onClose }: { meta: NoteMeta; me: Me | null; onChange: (m: NoteMeta) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = typeof window !== "undefined" ? window.location.href.split("#")[0] : "";

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function setAccess(linkAccess: NoteMeta["linkAccess"]) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/notes/${meta.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ linkAccess }),
    });
    setBusy(false);
    if (res.ok) onChange({ ...meta, linkAccess });
    else setError("Couldn't update sharing. Try again.");
  }

  async function remove() {
    if (!window.confirm("Delete this note for everyone? This can't be undone.")) return;
    const res = await fetch(`/api/notes/${meta.id}`, { method: "DELETE" });
    if (res.ok) {
      forgetNote(meta.id);
      router.push("/");
    } else setError("Couldn't delete the note.");
  }

  const isOwner = meta.access === "owner";

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="menu-surface m-auto w-[min(28rem,calc(100vw-2rem))] p-0 backdrop:bg-black/40"
    >
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Share note</h2>
          <button onClick={() => ref.current?.close()} aria-label="Close" className="grid size-7 place-items-center rounded-md hover:bg-hover">
            <Icon name="close" />
          </button>
        </div>

        <div className="flex gap-2">
          <input readOnly value={url} aria-label="Note link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2.5 text-sm text-muted" />
          <button onClick={copy} className="btn-primary h-9 px-3 text-sm">
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>

        <div className="mt-5">
          <p className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">General access</p>
          {isOwner ? (
            <div role="radiogroup" aria-label="General access" className="space-y-1">
              {OPTIONS.map((o) => (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={meta.linkAccess === o.value}
                  disabled={busy}
                  onClick={() => setAccess(o.value)}
                  className={`flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left ${meta.linkAccess === o.value ? "border-accent bg-hover" : "border-transparent hover:bg-hover"}`}
                >
                  <Icon name={o.icon} />
                  <span>
                    <span className="block text-sm font-medium">{o.title}</span>
                    <span className="block text-xs text-muted">{o.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">
              {meta.owner
                ? `${meta.owner.name} owns this note. ${meta.linkAccess === "edit" ? "Anyone with the link can edit." : "Anyone with the link can view."}`
                : `Only the person who created this note can change its sharing or delete it. ${meta.linkAccess === "edit" ? "Anyone with the link can edit." : "Anyone with the link can view."}`}
              {!me?.user && me && (me.providers.github || me.providers.dev) && (
                <>
                  {" "}
                  <a href={signInUrl(me, "/new")} className="text-accent underline">Sign in</a> to create notes you control.
                </>
              )}
            </p>
          )}
          {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
        </div>

        {isOwner && (
          <div className="mt-5 border-t border-line pt-4">
            <button onClick={remove} className="btn-ghost h-8 px-2.5 text-sm text-red-600 dark:text-red-400">
              <Icon name="trash" size={14} /> Delete note
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
