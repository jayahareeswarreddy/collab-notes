/** Notes opened in this browser, so signed-out users can find them again. */
export type RecentNote = { id: string; title: string; visitedAt: number };

const KEY = "collab-notes:recent";
const MAX = 50;

export function loadRecent(): RecentNote[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function rememberNote(id: string, title: string) {
  try {
    const list = loadRecent().filter((n) => n.id !== id);
    list.unshift({ id, title, visitedAt: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    // storage unavailable
  }
}

export function forgetNote(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(loadRecent().filter((n) => n.id !== id)));
  } catch {
    // storage unavailable
  }
}
