import * as Y from "yjs";
import { Database } from "@hocuspocus/extension-database";
import type { Configuration, Hocuspocus } from "@hocuspocus/server";
import { NOTE_ID, deleteEmptyNotes, getNote, latestVersionTime, loadDocument, recordVisit, saveVersion, storeDocument } from "./db";
import { ANON_COOKIE, SESSION_COOKIE, anonIdFor, readCookie, verifySessionToken, type Session } from "./session";
import { accessFor, canEdit, type Access } from "./access";

export type CollabContext = { user: Session | null; access: Access };

/** Take an automatic snapshot at most this often while a note is being edited. */
const AUTO_VERSION_INTERVAL = 10 * 60 * 1000;

export const titleOf = (doc: Y.Doc) => doc.getText("title").toString().trim();

const isBlankParagraph = (node: Y.XmlElement | Y.XmlText | Y.XmlHook) =>
  node instanceof Y.XmlElement && node.nodeName === "paragraph" && node.toString().replace(/<[^>]*>/g, "").trim() === "";

/**
 * A note is empty when it has no title and its body is nothing but blank
 * paragraphs (the editor inserts one on open). Comment threads alone don't
 * count. Any other shared data is treated as content, to be safe.
 */
export function isEmptyNote(doc: Y.Doc): boolean {
  if (titleOf(doc)) return false;
  if (!doc.getXmlFragment("default").toArray().every(isBlankParagraph)) return false;
  for (const [name, type] of doc.share) {
    if (name === "title" || name === "default" || name === "threads") continue;
    if (type._length > 0 || type._map.size > 0) return false;
  }
  return true;
}

/** Empty notes untouched for this long are deleted (a grace period so a fresh link can still be shared). */
export const EMPTY_NOTE_TTL = 60 * 60 * 1000;

export function collabConfiguration(): Partial<Configuration<CollabContext>> {
  return {
    name: "collab-notes",
    extensions: [
      new Database({
        fetch: async ({ documentName }) => loadDocument(documentName),
        store: async ({ documentName, state, document }) => {
          const empty = isEmptyNote(document);
          // The note may have been deleted while this store was pending.
          if (!storeDocument(documentName, state, titleOf(document), empty) || empty) return;
          const last = latestVersionTime(documentName);
          if (last === null || Date.now() - last > AUTO_VERSION_INTERVAL) {
            saveVersion(documentName, state, { auto: true });
          }
        },
      }),
    ],

    // Runs for every WebSocket connection before any document data is sent.
    async onConnect({ documentName, requestHeaders, connectionConfig, context }) {
      if (!NOTE_ID.test(documentName)) throw new Error("Invalid document name");
      const note = getNote(documentName);
      if (!note) throw new Error("Note not found");

      const cookie = requestHeaders.get("cookie");
      const user = await verifySessionToken(readCookie(cookie, SESSION_COOKIE));
      const access = accessFor(note, { user, anonId: anonIdFor(readCookie(cookie, ANON_COOKIE)) });
      if (access === "none") throw new Error("Forbidden");

      connectionConfig.readOnly = !canEdit(access);
      if (user) recordVisit(user.id, documentName);
      Object.assign(context, { user, access });
    },

    // Clients ask for a named snapshot with a stateless message.
    async onStateless({ connection, document, documentName, payload }) {
      let msg: { type?: string; label?: unknown };
      try {
        msg = JSON.parse(payload);
      } catch {
        return;
      }
      if (msg.type !== "save-version" || connection.readOnly) return;
      const ctx = connection.context as CollabContext;
      const label = typeof msg.label === "string" ? msg.label.slice(0, 80) : null;
      saveVersion(documentName, Y.encodeStateAsUpdate(document), { label, author: ctx.user?.name ?? null, auto: false });
      document.broadcastStateless(JSON.stringify({ type: "versions-changed" }));
    },
  };
}

// Route handlers use this to drop live connections after sharing changes,
// so clients reconnect under the new permissions.
const g = globalThis as unknown as { __collabNotesHocuspocus?: Hocuspocus<CollabContext> };
export const registerHocuspocus = (h: Hocuspocus<CollabContext>) => (g.__collabNotesHocuspocus = h);
export const closeNoteConnections = (noteId: string) => g.__collabNotesHocuspocus?.closeConnections(noteId);

/** Remove empty notes nobody has touched for a while and nobody has open. */
export function sweepEmptyNotes(h: Hocuspocus<CollabContext>, now = Date.now()) {
  return deleteEmptyNotes(now - EMPTY_NOTE_TTL, (id) => h.documents.has(id));
}
