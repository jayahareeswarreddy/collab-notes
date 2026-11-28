import { Server } from "@hocuspocus/server";
import { SQLite } from "@hocuspocus/extension-sqlite";

const port = Number(process.env.PORT ?? 1234);

// Document names are random note IDs from the web app. Reject anything else
// so the server can't be used as a general-purpose Yjs relay.
const VALID_NAME = /^[A-Za-z0-9_-]{6,32}$/;

const server = new Server({
  name: "collab-notes",
  port,
  // Persist Yjs updates; writes are debounced by Hocuspocus.
  extensions: [new SQLite({ database: process.env.DB_PATH ?? "notes.sqlite" })],
  websocketOptions: { maxPayload: 1024 * 1024 },
  async onConnect({ documentName }) {
    if (!VALID_NAME.test(documentName)) {
      throw new Error("Invalid document name");
    }
  },
});

server.listen();
