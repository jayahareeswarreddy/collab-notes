import Link from "next/link";
import HomeClient from "@/components/HomeClient";
import ThemeToggle from "@/components/ThemeToggle";
import { Logo } from "@/components/Logo";

const FEATURES = [
  ["Live cursors", "See who's here and where they're typing. Click an avatar to follow them."],
  ["Comments", "Select text to start a thread. Reply, resolve, reopen."],
  ["Version history", "Automatic snapshots plus named versions you can preview and restore."],
  ["Works offline", "Keep typing without a connection; changes merge when you're back."],
  ["Rich blocks", "Type “/” for headings, to-dos, tables and highlighted code."],
  ["Sharing", "Edit, view-only or private links. Export to Markdown or PDF."],
];

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-5">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Logo /> Collab Notes
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <a href="https://github.com/jayahareeswarreddy/collab-notes" className="btn-ghost hidden h-8 px-2.5 text-sm sm:inline-flex">
            Source
          </a>
          <ThemeToggle />
          <HomeClient slot="user" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        <section className="pt-16 pb-12 sm:pt-24">
          <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">Notes you write together, in real time.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted text-pretty">
            Share a link and edit side by side. Every keystroke merges conflict-free, even when someone goes offline.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" prefetch={false} className="btn-primary h-11 px-5 text-base">
              New note
            </Link>
          </div>
        </section>

        <HomeClient slot="notes" />

        <section aria-label="Features" className="grid gap-x-8 gap-y-6 border-t border-line py-12 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([title, body]) => (
            <div key={title}>
              <h2 className="text-sm font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mx-auto max-w-5xl border-t border-line px-5 py-6 text-xs text-muted">
        Next.js · Tiptap · Yjs · Hocuspocus · SQLite
      </footer>
    </div>
  );
}
