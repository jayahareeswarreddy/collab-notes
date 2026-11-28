/**
 * Integration tests for the sync server: real WebSocket connections against
 * the real Hocuspocus configuration, with a throwaway SQLite database.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import WS from "ws";
import * as Y from "yjs";
import { HocuspocusProvider, HocuspocusProviderWebsocket } from "@hocuspocus/provider";

const dir = mkdtempSync(join(tmpdir(), "collab-notes-"));
process.env.DATA_DIR = dir;

const PORT = 4321;
const URL = `ws://127.0.0.1:${PORT}/collab`;

// Imported after DATA_DIR is set so the database opens in the temp folder.
const { startServer } = await import("../server/index");
const db = await import("../src/lib/server/db");
const { createSessionToken, SESSION_COOKIE } = await import("../src/lib/server/session");

type Server = Awaited<ReturnType<typeof startServer>>;
let server: Server;
const providers: HocuspocusProvider[] = [];

before(async () => {
  server = await startServer({ port: PORT, withNext: false });
});
after(async () => {
  providers.forEach((p) => p.destroy());
  await server.destroy();
  db.db.close();
  rmSync(dir, { recursive: true, force: true });
});

const alice = db.upsertUser({ provider: "test", providerId: "alice", login: "alice", name: "Alice", avatarUrl: null });
const bob = db.upsertUser({ provider: "test", providerId: "bob", login: "bob", name: "Bob", avatarUrl: null });
const cookieFor = async (u: { id: string; login: string; name: string }) =>
  `${SESSION_COOKIE}=${await createSessionToken({ id: u.id, login: u.login, name: u.name, avatar: null })}`;

/** Connect a client, optionally sending a session cookie like a browser would. */
function connect(name: string, cookie?: string) {
  const doc = new Y.Doc();
  const websocketProvider = new HocuspocusProviderWebsocket({
    url: URL,
    WebSocketPolyfill: class extends WS {
      constructor(url: string, protocols?: string | string[]) {
        super(url, protocols, { headers: cookie ? { cookie } : {} });
      }
    },
  });
  const provider = new HocuspocusProvider({ websocketProvider, name, document: doc });
  provider.attach();
  providers.push(provider);
  const synced = new Promise<void>((resolve) => provider.on("synced", () => resolve()));
  const denied = new Promise<string>((resolve) =>
    provider.on("authenticationFailed", ({ reason }: { reason: string }) => resolve(reason)),
  );
  const close = () => {
    provider.destroy();
    websocketProvider.destroy();
  };
  return { doc, provider, synced, denied, close, text: doc.getText("t") };
}

const waitFor = async (cond: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 25));
  }
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("two clients converge and the note survives a server restart", async () => {
  db.createNote("converge01", null);
  const a = connect("converge01");
  const b = connect("converge01");
  await Promise.all([a.synced, b.synced]);

  a.text.insert(0, "Hello");
  b.text.insert(0, "World ");
  await waitFor(() => a.text.toString() === b.text.toString() && a.text.length === 11);
  const merged = a.text.toString();
  a.doc.getText("title").insert(0, "Greetings");

  await sleep(300);
  a.close();
  b.close();
  await server.destroy(); // flushes pending stores
  server = await startServer({ port: PORT, withNext: false });

  const c = connect("converge01");
  await c.synced;
  assert.equal(c.text.toString(), merged);
  assert.equal(db.getNote("converge01")?.title, "Greetings", "title is copied to the notes table");
  c.close();
});

test("invalid and unknown note names are rejected", async () => {
  assert.equal(await connect("../etc").denied, "permission-denied");
  assert.equal(await connect("doesnotexist").denied, "permission-denied");
});

test("private notes: only the owner can connect", async () => {
  db.createNote("private001", alice.id);
  db.setLinkAccess("private001", "private");

  assert.equal(await connect("private001").denied, "permission-denied", "anonymous");
  assert.equal(await connect("private001", await cookieFor(bob)).denied, "permission-denied", "other user");
  assert.equal(await connect("private001", "cn_session=forged.token.value").denied, "permission-denied", "bad token");

  const owner = connect("private001", await cookieFor(alice));
  await owner.synced;
  owner.close();
});

test("notes made without an account belong to the browser that created them", async () => {
  const { anonIdFor, ANON_COOKIE } = await import("../src/lib/server/session");
  const secret = "creator-browser-secret-0123456789";
  db.createNote("anonpriv01", null, anonIdFor(secret));
  db.setLinkAccess("anonpriv01", "private");

  assert.equal(await connect("anonpriv01").denied, "permission-denied", "another browser");
  assert.equal(await connect("anonpriv01", `${ANON_COOKIE}=someone-else-secret-0123456789`).denied, "permission-denied");
  const creator = connect("anonpriv01", `${ANON_COOKIE}=${secret}`);
  await creator.synced;
  creator.close();
});

test("view-only links cannot change the document", async () => {
  db.createNote("viewonly01", alice.id);
  db.setLinkAccess("viewonly01", "view");

  const owner = connect("viewonly01", await cookieFor(alice));
  const viewer = connect("viewonly01", await cookieFor(bob));
  await Promise.all([owner.synced, viewer.synced]);

  owner.text.insert(0, "from owner");
  await waitFor(() => viewer.text.toString() === "from owner");

  viewer.text.insert(0, "HACK ");
  await sleep(500);
  assert.equal(owner.text.toString(), "from owner", "viewer edit must not reach other clients");
  owner.close();
  viewer.close();
});

test("named versions are saved on request and auto-snapshots on store", async () => {
  db.createNote("versions01", null);
  const a = connect("versions01");
  await a.synced;
  a.text.insert(0, "draft one");
  await sleep(2500); // Hocuspocus debounces stores (2s)
  assert.equal(db.listVersions("versions01").filter((v) => v.auto).length, 1, "first store creates an auto snapshot");

  const changed = new Promise<string>((r) => a.provider.on("stateless", ({ payload }: { payload: string }) => r(payload)));
  a.provider.sendStateless(JSON.stringify({ type: "save-version", label: "Milestone" }));
  assert.equal(JSON.parse(await changed).type, "versions-changed");

  const named = db.listVersions("versions01").find((v) => v.label === "Milestone");
  assert.ok(named, "named version exists");
  const restored = new Y.Doc();
  Y.applyUpdate(restored, db.getVersionData("versions01", named!.id)!);
  assert.equal(restored.getText("t").toString(), "draft one");
  a.close();
});
