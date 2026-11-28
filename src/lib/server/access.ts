import type { NoteRow } from "./db";
import type { Session } from "./session";

export type Access = "owner" | "edit" | "view" | "none";

/** Who is asking: a signed-in user and/or this browser's anonymous identity (hashed). */
export type Actor = { user: Session | null; anonId: string | null };

/**
 * Who can do what with a note:
 * - The owner can edit, change sharing and delete. That's the signed-in creator,
 *   or for notes made without an account, the browser that created them.
 * - Everyone else gets what the note's link setting allows: edit, view-only, or nothing.
 * - Old notes with no recorded creator stay editable by anyone with the link.
 */
export function accessFor(note: NoteRow, actor: Actor): Access {
  if (note.owner_id) {
    if (actor.user?.id === note.owner_id) return "owner";
  } else if (note.anon_owner) {
    if (actor.anonId === note.anon_owner) return "owner";
  } else {
    return "edit";
  }
  if (note.link_access === "edit") return "edit";
  if (note.link_access === "view") return "view";
  return "none";
}

export const canEdit = (a: Access) => a === "owner" || a === "edit";
export const canView = (a: Access) => a !== "none";
