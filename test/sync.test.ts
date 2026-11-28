import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";

const PORT = 4321;
const URL = `ws://127.0.0.1:${PORT}`;
const dir = mkdtempSync(join(tmpdir(), "collab-notes-"));
const DB = join(dir, "test.sqlite");
after(() => rmSync(dir, { recursive: true, force: true }));

function startServer(): Promise<ChildProcess> {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
      env: { ...process.env, PORT: String(PORT), DB_PATH: DB },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const timer = setTimeout(() => reject(new Error("server did not start")), 15000);
    proc.stdout!.on("data", (d) => {
      if (String(d).includes(String(PORT))) { clearTimeout(timer); resolve(proc); }
    });
    proc.on("exit", (code) => reject(new Error(`server exited ${code}`)));
  });
}

function stopServer(proc: ChildProcess) {
  return new Promise<void>((resolve) => {
    if (proc.exitCode !== null || proc.signalCode !== null) return resolve();
    proc.removeAllListeners("exit");
    proc.on("exit", () => resolve());
    proc.kill("SIGINT");
  });
}

function connect(name: string) {
  const doc = new Y.Doc();
  const provider = new HocuspocusProvider({ url: URL, name, document: doc });
  const synced = new Promise<void>((r) => provider.on("synced", () => r()));
  return { doc, provider, synced, text: doc.getText("t") };
}

const waitFor = async (cond: () => boolean, ms = 5000) => {
  const end = Date.now() + ms;
  while (!cond()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 25)); }
};

test("two clients converge, and the note survives a server restart", async () => {
  let server = await startServer();
  try {
    const a = connect("testnote01");
    const b = connect("testnote01");
    await Promise.all([a.synced, b.synced]);

    // Concurrent edits from both sides.
    a.text.insert(0, "Hello");
    b.text.insert(0, "World ");
    await waitFor(() => a.text.toString() === b.text.toString() && a.text.length === 11);
    const merged = a.text.toString();

    a.provider.destroy(); b.provider.destroy();
    await new Promise((r) => setTimeout(r, 2500)); // let the debounced store flush
    await stopServer(server);

    server = await startServer();
    const c = connect("testnote01");
    await c.synced;
    await waitFor(() => c.text.toString() === merged);
    assert.equal(c.text.toString(), merged);
    c.provider.destroy();
  } finally {
    await stopServer(server);
  }
});

test("server rejects invalid note names", async () => {
  const server = await startServer();
  try {
    const doc = new Y.Doc();
    const provider = new HocuspocusProvider({ url: URL, name: "../etc", document: doc });
    let synced = false;
    provider.on("synced", () => { synced = true; });
    const reason = await new Promise<string>((r) => provider.on("authenticationFailed", (e: { reason: string }) => r(e.reason)));
    assert.equal(reason, "permission-denied");
    assert.equal(synced, false);
    provider.destroy();
  } finally {
    await stopServer(server);
  }
});
