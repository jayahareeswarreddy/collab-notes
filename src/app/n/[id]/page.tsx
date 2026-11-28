import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NoteRoomClient from "@/components/NoteRoomClient";
import { getNote, NOTE_ID } from "@/lib/server/db";

// Link previews show the note's title, except for private notes.
export async function generateMetadata({ params }: PageProps<"/n/[id]">): Promise<Metadata> {
  const { id } = await params;
  const note = NOTE_ID.test(id) ? getNote(id) : undefined;
  const title = note && note.link_access !== "private" && note.title ? note.title : "Note";
  return {
    title: `${title} · Collab Notes`,
    openGraph: { title, siteName: "Collab Notes", description: "A collaborative note. Open the link to read or edit together." },
    robots: { index: false },
  };
}

const Loading = () => <p className="p-8 text-sm text-muted">Loading note…</p>;

// The shell is prerendered; the note ID is read per request inside Suspense.
export default function NotePage({ params }: PageProps<"/n/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Room params={params} />
    </Suspense>
  );
}

async function Room({ params }: Pick<PageProps<"/n/[id]">, "params">) {
  const { id } = await params;
  if (!NOTE_ID.test(id)) notFound();
  return <NoteRoomClient id={id} />;
}
