/**
 * How a person appears to collaborators: cursor label, avatar color, presence list.
 * - `uid` identifies the person (account ID when signed in, otherwise one per browser),
 *   so several tabs of the same person count as one.
 * - `sid` identifies this tab, so "follow" can target a specific cursor.
 */
export type Identity = { name: string; color: string; avatar?: string | null; uid: string; sid: string };

const COLORS = ["#e5484d", "#f76b15", "#d6a01d", "#30a46c", "#12a594", "#0090ff", "#6e56cf", "#d6409f"];
const ANIMALS = ["Otter", "Falcon", "Lynx", "Panda", "Heron", "Koala", "Badger", "Orca", "Fox", "Ibis"];
const KEY = "collab-notes:identity";

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const randomId = () => Math.random().toString(36).slice(2, 12);

const SESSION_ID = randomId();

type Saved = { name: string; color: string; id: string };

/** Anonymous identity, stable per browser. Call only on the client. */
export function loadIdentity(): Identity {
  let saved: Partial<Saved> = {};
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Saved>;
  } catch {
    // ignore corrupt or unavailable storage
  }
  const full: Saved = {
    name: saved.name || `${pick(ANIMALS)} ${Math.floor(Math.random() * 90 + 10)}`,
    color: saved.color || pick(COLORS),
    id: saved.id || randomId(),
  };
  if (full.name !== saved.name || full.color !== saved.color || full.id !== saved.id) saveIdentity({ ...full, uid: full.id });
  return { name: full.name, color: full.color, uid: `anon:${full.id}`, sid: SESSION_ID };
}

export function saveIdentity(identity: { name: string; color: string; uid: string }) {
  try {
    const id = identity.uid.replace(/^anon:/, "");
    localStorage.setItem(KEY, JSON.stringify({ name: identity.name, color: identity.color, id }));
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
