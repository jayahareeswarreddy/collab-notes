import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import NoteRoomClient from "@/components/NoteRoomClient";

export const metadata: Metadata = { title: "Note · Collab Notes" };

const Loading = () => <p className="p-8 text-sm opacity-60">Loading note…</p>;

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
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(id)) notFound();
  return <NoteRoomClient id={id} />;
}
