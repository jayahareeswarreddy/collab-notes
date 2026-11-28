"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { loadIdentity, saveIdentity, type Identity } from "@/lib/identity";
import Editor from "./Editor";

const COLLAB_URL = process.env.NEXT_PUBLIC_COLLAB_URL ?? "ws://localhost:1234";

type Status = "connecting" | "connected" | "disconnected";

export default function NoteRoom({ id }: { id: string }) {
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [identity, setIdentity] = useState<Identity>(loadIdentity);
  const [status, setStatus] = useState<Status>("connecting");
  const [peers, setPeers] = useState<Identity[]>([]);
  const [copied, setCopied] = useState(false);

  // The provider opens a WebSocket, so it must be created in the browser only.
  useEffect(() => {
    const doc = new Y.Doc();
    const p = new HocuspocusProvider({ url: COLLAB_URL, name: id, document: doc });

    p.on("status", ({ status }: { status: Status }) => setStatus(status));

    const updatePeers = () => {
      const states = Array.from(p.awareness?.getStates().values() ?? []);
      setPeers(states.map((s) => s.user as Identity | undefined).filter((u): u is Identity => !!u?.name));
    };
    p.awareness?.on("change", updatePeers);

    // Publishing a newly created external object is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(p);
    return () => {
      p.awareness?.off("change", updatePeers);
      p.destroy();
      doc.destroy();
    };
  }, [id]);

  function rename() {
    const name = window.prompt("Your display name", identity.name)?.trim();
    if (!name) return;
    const next = { ...identity, name: name.slice(0, 32) };
    saveIdentity(next);
    setIdentity(next);
  }

  async function share() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-black/10 bg-background/90 px-4 py-2.5 backdrop-blur dark:border-white/10">
        <Link href="/" className="font-semibold tracking-tight">Collab Notes</Link>
        <StatusDot status={status} />
        <div className="ml-auto flex items-center gap-3">
          <ul className="flex -space-x-2" aria-label="People in this note">
            {peers.map((p, i) => (
              <li
                key={i}
                title={p.name}
                className="grid size-7 place-items-center rounded-full text-xs font-semibold text-white ring-2 ring-background"
                style={{ background: p.color }}
              >
                {p.name.slice(0, 1).toUpperCase()}
              </li>
            ))}
          </ul>
          <button onClick={rename} className="rounded-md px-2 py-1 text-sm hover:bg-black/5 dark:hover:bg-white/10">
            {identity.name}
          </button>
          <button
            onClick={share}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
          >
            {copied ? "Link copied" : "Share"}
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
        {provider ? (
          <Editor provider={provider} identity={identity} />
        ) : (
          <p className="text-sm opacity-60">Loading note…</p>
        )}
      </main>
    </div>
  );
}

function StatusDot({ status }: { status: Status }) {
  const color = status === "connected" ? "bg-green-500" : status === "connecting" ? "bg-amber-400" : "bg-red-500";
  const label = status === "connected" ? "Live" : status === "connecting" ? "Connecting" : "Offline: edits will sync on reconnect";
  return (
    <span className="flex items-center gap-1.5 text-xs opacity-70">
      <span className={`size-2 rounded-full ${color}`} /> {label}
    </span>
  );
}
