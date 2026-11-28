/** How a person appears to collaborators: cursor label, avatar color, presence list. */
export type Identity = { name: string; color: string; avatar?: string | null; sid: string };

const COLORS = ["#e5484d", "#f76b15", "#d6a01d", "#30a46c", "#12a594", "#0090ff", "#6e56cf", "#d6409f"];
const ANIMALS = ["Otter", "Falcon", "Lynx", "Panda", "Heron", "Koala", "Badger", "Orca", "Fox", "Ibis"];
const KEY = "collab-notes:identity";

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

// One per tab, so two tabs of the same person can follow each other.
const SESSION_ID = Math.random().toString(36).slice(2, 10);

type Saved = { name: string; color: string };

/** Anonymous identity, stable per browser. Call only on the client. */
export function loadIdentity(): Identity {
  let saved: Saved | null = null;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) saved = JSON.parse(raw) as Saved;
  } catch {
    // ignore corrupt or unavailable storage
  }
  if (!saved?.name || !saved.color) {
    saved = { name: `${pick(ANIMALS)} ${Math.floor(Math.random() * 90 + 10)}`, color: pick(COLORS) };
    saveIdentity(saved);
  }
  return { ...saved, sid: SESSION_ID };
}

export function saveIdentity(identity: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ name: identity.name, color: identity.color }));
  } catch {
    // storage may be blocked; identity just won't persist
  }
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w)) // "Badger 93" → "B", not "B9"
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "?";
