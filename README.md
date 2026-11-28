# Collab Notes

Real-time collaborative notes. Open a note, share the link, and edit together, with live cursors, presence avatars and offline edits that merge cleanly when you reconnect.

> Project 1 of a series on real-time and developer tooling. Next up: a collaborative whiteboard built on the same sync engine.

## Features

- **Conflict-free co-editing.** Every note is a [Yjs](https://yjs.dev) CRDT document, so concurrent edits from any number of people always converge to the same result, with no locking and no "someone else is editing" banners.
- **Live cursors and presence.** See each collaborator's caret and name as they type, plus avatars of everyone in the note.
- **Offline-tolerant.** Keep typing when the connection drops. Changes sync as soon as it comes back.
- **Persistence.** The sync server stores document updates in SQLite, so notes survive restarts.
- **Rich text.** Headings, lists, quotes, code blocks and Markdown shortcuts (`# `, `- `, `> `, ` ``` `).
- **No sign-up.** Each browser gets an anonymous name and color, which you can rename.

## Architecture

```
 Browser A ─┐                         ┌──────────────────────┐
            │  WebSocket (Yjs sync +  │  Hocuspocus server   │
 Browser B ─┼─ awareness protocol) ──►│  server/index.ts     │──► SQLite
            │                         │  validates note IDs  │
 Browser C ─┘                         └──────────────────────┘

 Next.js app (src/): landing page, /new → random note ID, /n/[id] → editor
```

| Layer | Choice | Why |
|---|---|---|
| Editor | Tiptap 3 (ProseMirror) | Mature rich-text model with first-class Yjs bindings |
| Sync model | Yjs CRDT | Merges concurrent and offline edits without a central lock |
| Sync server | Hocuspocus | Yjs WebSocket server with hooks for auth and persistence |
| Storage | SQLite | Zero-config persistence; swappable for Postgres or Redis |
| App | Next.js 16 (App Router, Partial Prerendering) | Static shell with the note loaded client-side |

**Key decisions**
- The editor and WebSocket only run in the browser (`next/dynamic` with `ssr: false`), so the server never opens sync connections during rendering.
- Undo/redo comes from Yjs rather than ProseMirror's history, so undo only reverts *your* changes, not your collaborators'.
- The server rejects any document name that isn't a note ID (`onConnect` hook), so it can't be used as an open Yjs relay. WebSocket payloads are capped at 1 MB.

## Running locally

```bash
npm install
npm run dev        # Next.js on :3000 and the sync server on :1234
```

Open http://localhost:3000, click **New note**, then open the same URL in a second window.

| Script | What it does |
|---|---|
| `npm run dev` | Web app and sync server together |
| `npm test` | Integration tests: starts a real sync server and connects two Yjs clients |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run build` | Production build |

## Tests

[`test/sync.test.ts`](test/sync.test.ts) runs against a real server process:
1. Two clients make concurrent edits, and both converge to the same text.
2. The server restarts, and a new client loads the persisted note.
3. An invalid document name is rejected with `permission-denied`.

## Roadmap

- [ ] Accounts and private notes (access checks in `onAuthenticate`)
- [ ] Note list and titles
- [ ] Version history (Yjs snapshots)
- [ ] Comments
- [ ] Deploy: web on Vercel, sync server on Fly.io or Railway

## License

MIT
