export type Identity = { name: string; color: string };

const COLORS = ["#e5484d", "#f76b15", "#ffc53d", "#30a46c", "#12a594", "#0090ff", "#6e56cf", "#d6409f"];
const ANIMALS = ["Otter", "Falcon", "Lynx", "Panda", "Heron", "Koala", "Badger", "Orca", "Fox", "Ibis"];
const KEY = "collab-notes:identity";

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

/** Anonymous identity, stable per browser. Call only on the client. */
export function loadIdentity(): Identity {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as Identity;
  } catch {
    // ignore corrupt or unavailable storage
  }
  const identity = { name: `${pick(ANIMALS)} ${Math.floor(Math.random() * 90 + 10)}`, color: pick(COLORS) };
  saveIdentity(identity);
  return identity;
}

export function saveIdentity(identity: Identity) {
  try {
    localStorage.setItem(KEY, JSON.stringify(identity));
  } catch {
    // storage may be blocked; identity just won't persist
  }
}
