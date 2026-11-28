import type { NoteRow } from "./db";
import type { Session } from "./session";

export type Access = "owner" | "edit" | "view" | "none";

/**
 * Who can do what with a note:
 * - The owner can always edit and change sharing.
 * - Notes created while signed out have no owner and are editable by anyone with the link.
 * - Otherwise the note's link setting decides: edit, view-only, or private (owner only).
 */
export function accessFor(note: NoteRow, user: Session | null): Access {
  if (note.owner_id && user?.id === note.owner_id) return "owner";
  if (!note.owner_id) return "edit";
  if (note.link_access === "edit") return "edit";
  if (note.link_access === "view") return "view";
  return "none";
}

export const canEdit = (a: Access) => a === "owner" || a === "edit";
export const canView = (a: Access) => a !== "none";
