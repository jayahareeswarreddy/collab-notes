"use client";

import dynamic from "next/dynamic";

// Rendered only in the browser: it reads localStorage and opens a WebSocket.
const NoteRoom = dynamic(() => import("./NoteRoom"), {
  ssr: false,
  loading: () => <p className="p-8 text-sm opacity-60">Loading note…</p>,
});

export default function NoteRoomClient({ id }: { id: string }) {
  return <NoteRoom id={id} />;
}
