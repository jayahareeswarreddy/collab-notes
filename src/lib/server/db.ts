import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

/**
 * One SQLite file holds everything: users, note metadata, Yjs document state
 * and version snapshots. The custom server and Next.js route handlers run in
 * the same process; each opens its own connection (WAL mode makes that safe).
 */
function open() {
  const dir = process.env.DATA_DIR ?? join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true });
  // The busy timeout must apply before the first statement: several build
  // workers or processes can open the file at the same moment.
  const db = new DatabaseSync(join(dir, "collab-notes.sqlite"), { timeout: 10_000 });
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      provider_id TEXT NOT NULL,
      login TEXT NOT NULL,
      name TEXT NOT NULL,
      avatar_url TEXT,
      created_at INTEGER NOT NULL,
      UNIQUE (provider, provider_id)
    );
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      owner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL DEFAULT '',
      link_access TEXT NOT NULL DEFAULT 'edit' CHECK (link_access IN ('edit', 'view', 'private')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS documents (
      note_id TEXT PRIMARY KEY REFERENCES notes(id) ON DELETE CASCADE,
      data BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      label TEXT,
      author TEXT,
      auto INTEGER NOT NULL DEFAULT 0,
      data BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS versions_note ON versions (note_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS visits (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
      visited_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, note_id)
    );
  `);
  // Migration: notes created without an account remember which browser made them.
  const cols = db.prepare("PRAGMA table_info(notes)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "anon_owner")) db.exec("ALTER TABLE notes ADD COLUMN anon_owner TEXT");
  return db;
}

const g = globalThis as unknown as { __collabNotesDb?: DatabaseSync };

/**
 * Opened on first use, not on import, so `next build` (which imports route
 * modules to collect config) never touches the database.
 */
export const db = new Proxy({} as DatabaseSync, {
  get(_target, prop) {
    const real = (g.__collabNotesDb ??= open());
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export type LinkAccess = "edit" | "view" | "private";

export type UserRow = { id: string; login: string; name: string; avatar_url: string | null };
export type NoteRow = {
  id: string;
  owner_id: string | null;
  /** Hash of the creating browser's secret, for notes made without an account. */
  anon_owner: string | null;
  title: string;
  link_access: LinkAccess;
  created_at: number;
  updated_at: number;
};
export type VersionRow = { id: number; created_at: number; label: string | null; author: string | null; auto: number };

export const NOTE_ID = /^[A-Za-z0-9_-]{6,32}$/;

export function getNote(id: string): NoteRow | undefined {
  return db.prepare("SELECT * FROM notes WHERE id = ?").get(id) as NoteRow | undefined;
}

export function createNote(id: string, ownerId: string | null, anonOwner: string | null = null) {
  const now = Date.now();
  db.prepare("INSERT INTO notes (id, owner_id, anon_owner, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").run(
    id,
    ownerId,
    ownerId ? null : anonOwner,
    now,
    now,
  );
}

/** Notes this browser created while signed out. */
export function listNotesForAnon(anonOwner: string) {
  return db
    .prepare(
      `SELECT id, title, link_access, updated_at, 1 AS owned FROM notes
       WHERE owner_id IS NULL AND anon_owner = ?
         AND EXISTS (SELECT 1 FROM documents d WHERE d.note_id = notes.id)
       ORDER BY updated_at DESC LIMIT 200`,
    )
    .all(anonOwner) as { id: string; title: string; link_access: LinkAccess; updated_at: number; owned: number }[];
}

export function setLinkAccess(id: string, access: LinkAccess) {
  db.prepare("UPDATE notes SET link_access = ? WHERE id = ?").run(access, id);
}

export function deleteNote(id: string) {
  db.prepare("DELETE FROM notes WHERE id = ?").run(id);
}

export function getUser(id: string): UserRow | undefined {
  return db.prepare("SELECT id, login, name, avatar_url FROM users WHERE id = ?").get(id) as UserRow | undefined;
}

export function upsertUser(u: { provider: string; providerId: string; login: string; name: string; avatarUrl: string | null }): UserRow {
  const existing = db
    .prepare("SELECT id FROM users WHERE provider = ? AND provider_id = ?")
    .get(u.provider, u.providerId) as { id: string } | undefined;
  if (existing) {
    db.prepare("UPDATE users SET login = ?, name = ?, avatar_url = ? WHERE id = ?").run(u.login, u.name, u.avatarUrl, existing.id);
    return getUser(existing.id)!;
  }
  const id = crypto.randomUUID();
  db.prepare(
    "INSERT INTO users (id, provider, provider_id, login, name, avatar_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(id, u.provider, u.providerId, u.login, u.name, u.avatarUrl, Date.now());
  return getUser(id)!;
}

export function recordVisit(userId: string, noteId: string) {
  db.prepare(
    `INSERT INTO visits (user_id, note_id, visited_at) VALUES (?, ?, ?)
     ON CONFLICT (user_id, note_id) DO UPDATE SET visited_at = excluded.visited_at`,
  ).run(userId, noteId, Date.now());
}

/** Notes a user owns or has opened, most recently active first. */
export function listNotesForUser(userId: string) {
  return db
    .prepare(
      `SELECT n.id, n.title, n.link_access, n.updated_at, n.owner_id = ? AS owned
       FROM notes n
       LEFT JOIN visits v ON v.note_id = n.id AND v.user_id = ?
       WHERE (n.owner_id = ? OR (v.user_id IS NOT NULL AND (n.link_access != 'private' OR n.owner_id = ?)))
         AND EXISTS (SELECT 1 FROM documents d WHERE d.note_id = n.id)
       ORDER BY n.updated_at DESC
       LIMIT 200`,
    )
    .all(userId, userId, userId, userId) as { id: string; title: string; link_access: LinkAccess; updated_at: number; owned: number }[];
}

export function loadDocument(noteId: string): Uint8Array | null {
  const row = db.prepare("SELECT data FROM documents WHERE note_id = ?").get(noteId) as { data: Uint8Array } | undefined;
  return row ? new Uint8Array(row.data) : null;
}

/**
 * Save a note's document. Empty documents are not kept: the stored copy is
 * dropped, so a note nobody wrote anything in has no `documents` row. Lists
 * skip such notes and `deleteEmptyNotes` removes them after a grace period.
 * Returns false if the note no longer exists (deleted while still open).
 */
export function storeDocument(noteId: string, data: Uint8Array, title: string, empty = false): boolean {
  if (!getNote(noteId)) return false;
  if (empty) {
    db.prepare("DELETE FROM documents WHERE note_id = ?").run(noteId);
  } else {
    db.prepare(
      `INSERT INTO documents (note_id, data) VALUES (?, ?)
       ON CONFLICT (note_id) DO UPDATE SET data = excluded.data`,
    ).run(noteId, data);
  }
  db.prepare("UPDATE notes SET title = ?, updated_at = ? WHERE id = ?").run(empty ? "" : title.slice(0, 200), Date.now(), noteId);
  return true;
}

/** True if the note has saved content (title or body). */
export const hasContent = (noteId: string) => !!db.prepare("SELECT 1 FROM documents WHERE note_id = ?").get(noteId);

/** Of the given IDs, the ones that don't exist or have nothing in them. */
export function missingNotes(ids: string[]): string[] {
  const has = db.prepare("SELECT 1 FROM notes n JOIN documents d ON d.note_id = n.id WHERE n.id = ?");
  return ids.filter((id) => !has.get(id));
}

/** Delete notes with no content that nobody has touched since `before`, except those in `keep` (open right now). */
export function deleteEmptyNotes(before: number, keep: (id: string) => boolean = () => false): number {
  const rows = db
    .prepare("SELECT id FROM notes n WHERE updated_at < ? AND NOT EXISTS (SELECT 1 FROM documents d WHERE d.note_id = n.id)")
    .all(before) as { id: string }[];
  const del = db.prepare("DELETE FROM notes WHERE id = ?");
  let n = 0;
  for (const { id } of rows) if (!keep(id)) n += Number(del.run(id).changes);
  return n;
}

export function latestVersionTime(noteId: string): number | null {
  const row = db.prepare("SELECT MAX(created_at) AS t FROM versions WHERE note_id = ?").get(noteId) as { t: number | null };
  return row.t;
}

export function saveVersion(noteId: string, data: Uint8Array, opts: { label?: string | null; author?: string | null; auto: boolean }) {
  db.prepare("INSERT INTO versions (note_id, created_at, label, author, auto, data) VALUES (?, ?, ?, ?, ?, ?)").run(
    noteId,
    Date.now(),
    opts.label ?? null,
    opts.author ?? null,
    opts.auto ? 1 : 0,
    data,
  );
}

export function listVersions(noteId: string): VersionRow[] {
  return db
    .prepare("SELECT id, created_at, label, author, auto FROM versions WHERE note_id = ? ORDER BY created_at DESC, id DESC LIMIT 100")
    .all(noteId) as VersionRow[];
}

export function getVersionData(noteId: string, versionId: number): Uint8Array | null {
  const row = db.prepare("SELECT data FROM versions WHERE note_id = ? AND id = ?").get(noteId, versionId) as
    | { data: Uint8Array }
    | undefined;
  return row ? new Uint8Array(row.data) : null;
}
