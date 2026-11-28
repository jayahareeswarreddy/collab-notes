import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">Collab Notes</h1>
      <p className="text-lg opacity-70">
        Real-time notes you write together. Open a note, share the link, and see everyone&apos;s cursor as they
        type. Edits made offline merge when you reconnect.
      </p>
      <div>
        <Link
          href="/new"
          prefetch={false}
          className="inline-block rounded-lg bg-foreground px-5 py-2.5 font-medium text-background hover:opacity-90"
        >
          New note
        </Link>
      </div>
      <p className="text-sm opacity-50">Built with Next.js, Tiptap, Yjs (CRDT) and Hocuspocus.</p>
    </main>
  );
}
