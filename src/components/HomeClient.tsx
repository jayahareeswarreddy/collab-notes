"use client";

import dynamic from "next/dynamic";

// Both pieces read browser-only state (cookies via fetch, localStorage).
const UserSlot = dynamic(() => import("./HomeParts").then((m) => m.HomeUser), { ssr: false, loading: () => <span className="size-8" /> });
const NotesSlot = dynamic(() => import("./HomeParts").then((m) => m.NotesList), { ssr: false });

export default function HomeClient({ slot }: { slot: "user" | "notes" }) {
  return slot === "user" ? <UserSlot /> : <NotesSlot />;
}
