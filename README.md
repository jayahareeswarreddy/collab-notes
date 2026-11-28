# Collab Notes

Real-time collaborative notes. Share a link and write together, with live cursors, comments, version history and private or view-only sharing. Every edit merges conflict-free, even when someone was offline.

**Live demo: https://collab-notes-w0qg.onrender.com** (free hosting: the first visit may take ~30s to wake up, and notes reset on redeploy). Open the same note in two windows to try it.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/jayahareeswarreddy/collab-notes)

![Two people editing the same note](docs/demo.gif)

| Editor | Comments |
|---|---|
| ![Editor](docs/editor-light.png) | ![Comments](docs/comments-light.png) |
| **Version history** | **Sharing** |
| ![Version history](docs/history-light.png) | ![Share dialog](docs/share-light.png) |

## Features

**Writing**
- Rich text: headings, lists, to-do lists, quotes, tables, links, highlights
- Code blocks with automatic syntax highlighting
- Slash commands: type `/` for a block menu; Markdown shortcuts (`# `, `- `, `[] `, ` ``` `) also work
- Formatting toolbar, plus a floating toolbar on text selection
- Co-edited title, live word and character count, light and dark themes

**Collaboration**
- Live cursors with name tags and presence avatars
- Follow mode: click someone's avatar to keep their cursor on screen
- Comment threads on selected text, with replies, resolve and reopen. Comments sync live, like the text.
- Version history: automatic snapshots every 10 minutes while people edit, plus named versions. Preview any version and restore it; the restore itself is undoable.
- Works offline. Edits made without a connection merge when it comes back.
- Status indicator: Saving… / Saved / Offline

**Accounts and sharing**
- Sign in with GitHub (optional; notes work without an account)
- Notes you create while signed in are yours. Choose **edit**, **view-only** or **private** link access, or delete the note.
- The server enforces access on every WebSocket connection: view-only users can't change the document, even with a modified client.
- "Your notes" list on the home page
- Export to Markdown, or print / save as PDF

## Architecture

```
                         one Node.js process, one port
 Browser ──HTTP──►  ┌─────────────────────────────────────────┐
                    │ Next.js 16: pages, API routes, OAuth    │
 Browser ──WS /collab─►│ Hocuspocus: Yjs sync, awareness, auth │──► SQLite (node:sqlite)
                    └─────────────────────────────────────────┘     users · notes · documents · versions
```

- **CRDT sync.** Each note is a Yjs document: the body (Tiptap/ProseMirror), a `Y.Text` title and a `Y.Map` of comment threads. Concurrent edits merge without locks.
- **One origin.** A custom server ([server/index.ts](server/index.ts)) passes HTTP to Next.js and WebSocket upgrades on `/collab` to Hocuspocus. Because the sync server sees the same session cookie as the app, it authorizes every connection in `onConnect` ([src/lib/server/collab.ts](src/lib/server/collab.ts)). Viewers get read-only connections.
- **Sessions.** Signed JWT in an httpOnly cookie (`jose`). OAuth uses a `state` cookie, and post-login redirects only accept same-site paths.
- **Versions.** Snapshots are full Yjs state updates. The client rebuilds one into a temporary doc to preview it, and restores by applying its content as a normal, undoable edit. The current state is snapshotted first.
- **Sharing changes apply immediately.** The server drops live connections for that note, and clients reconnect under the new rules.

| Layer | Choice |
|---|---|
| Editor | Tiptap 3 (ProseMirror), lowlight |
| Sync | Yjs + Hocuspocus 4 |
| App | Next.js 16 (App Router, Partial Prerendering), React 19, Tailwind 4 |
| Storage | SQLite via the built-in `node:sqlite` (no native dependencies) |
| Auth | GitHub OAuth, JWT sessions |
| Tests | `node:test` (sync server), Playwright (two-browser end-to-end) |

## Running locally

Requires Node.js 22.13+ (24 recommended).

```bash
npm install
cp .env.example .env.local    # ALLOW_DEV_LOGIN=1 enables a passwordless test login
npm run dev                   # http://localhost:3000
```

Open a note in two browser windows (one of them private/incognito) to see live collaboration.

To enable **GitHub sign-in**, create an OAuth app at https://github.com/settings/developers with the callback URL `http://localhost:3000/api/auth/github/callback`, then set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.

| Script | What it does |
|---|---|
| `npm run dev` | App and sync server with hot reload |
| `npm test` | Sync server integration tests: convergence, persistence, access control, versions |
| `npm run test:e2e` | Playwright: two real browsers co-edit, comment, restore versions, check sharing |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |

## Deploying

It's one Docker container. Mount a volume at `/data` for the database.

```bash
docker build -t collab-notes .
docker run -p 3000:3000 -v collab-data:/data \
  -e AUTH_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))") \
  -e APP_URL=https://your-domain \
  collab-notes
```

**Render (one click):** use the Deploy button above. The free plan works, but has no persistent disk, so notes reset when the service restarts or redeploys. Add a disk (paid) mounted at `/data` to keep them.

This works on any host that supports WebSockets and a persistent disk (Fly.io, Railway, Render, a VPS). Serverless platforms like Vercel can't host the WebSocket server.

## Tests

- [test/sync.test.mts](test/sync.test.mts) runs real WebSocket clients against the sync server: concurrent edits converge; notes persist across restarts; private notes reject anonymous users, other users and forged cookies; view-only clients can't change the document; named and automatic versions are saved.
- [e2e/notes.spec.ts](e2e/notes.spec.ts) drives Chromium windows as different people through co-editing, slash commands, Markdown export, comments, version restore, sharing permissions and theme.

## License

MIT
