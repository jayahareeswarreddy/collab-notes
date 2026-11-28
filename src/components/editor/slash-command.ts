import { Extension, type Editor, type Range } from "@tiptap/core";
import Suggestion from "@tiptap/suggestion";

export type SlashItem = {
  title: string;
  hint: string;
  keywords: string;
  run: (editor: Editor, range: Range) => void;
};

const chain = (editor: Editor, range: Range) => editor.chain().focus().deleteRange(range);

export const SLASH_ITEMS: SlashItem[] = [
  { title: "Text", hint: "Plain paragraph", keywords: "paragraph p", run: (e, r) => chain(e, r).setParagraph().run() },
  { title: "Heading 1", hint: "Large section heading", keywords: "h1 title", run: (e, r) => chain(e, r).setHeading({ level: 1 }).run() },
  { title: "Heading 2", hint: "Medium section heading", keywords: "h2 subtitle", run: (e, r) => chain(e, r).setHeading({ level: 2 }).run() },
  { title: "Heading 3", hint: "Small section heading", keywords: "h3", run: (e, r) => chain(e, r).setHeading({ level: 3 }).run() },
  { title: "Bullet list", hint: "Simple bulleted list", keywords: "ul unordered", run: (e, r) => chain(e, r).toggleBulletList().run() },
  { title: "Numbered list", hint: "List with numbers", keywords: "ol ordered", run: (e, r) => chain(e, r).toggleOrderedList().run() },
  { title: "To-do list", hint: "Checklist with tasks", keywords: "task todo checkbox", run: (e, r) => chain(e, r).toggleTaskList().run() },
  { title: "Quote", hint: "Call out a quotation", keywords: "blockquote", run: (e, r) => chain(e, r).toggleBlockquote().run() },
  { title: "Code block", hint: "Syntax-highlighted code", keywords: "pre snippet", run: (e, r) => chain(e, r).toggleCodeBlock().run() },
  {
    title: "Table",
    hint: "3 × 3 table with header",
    keywords: "grid",
    run: (e, r) => chain(e, r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  { title: "Divider", hint: "Horizontal rule", keywords: "hr line separator", run: (e, r) => chain(e, r).setHorizontalRule().run() },
];

export function filterSlashItems(query: string) {
  const q = query.toLowerCase().trim();
  if (!q) return SLASH_ITEMS;
  return SLASH_ITEMS.filter((i) => `${i.title} ${i.keywords}`.toLowerCase().includes(q));
}

/* A tiny external store the React menu subscribes to. */
export type SlashState = {
  open: boolean;
  items: SlashItem[];
  index: number;
  rect: DOMRect | null;
  select: ((item: SlashItem) => void) | null;
};
let state: SlashState = { open: false, items: [], index: 0, rect: null, select: null };
const listeners = new Set<() => void>();
const set = (patch: Partial<SlashState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const slashStore = {
  get: () => state,
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  setIndex: (index: number) => set({ index }),
};

export const SlashCommand = Extension.create({
  name: "slashCommand",
  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        char: "/",
        allowSpaces: false,
        items: ({ query }) => filterSlashItems(query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => ({
          onStart: (p) => set({ open: true, items: p.items, index: 0, rect: p.clientRect?.() ?? null, select: p.command }),
          onUpdate: (p) => set({ items: p.items, index: 0, rect: p.clientRect?.() ?? null, select: p.command }),
          onExit: () => set({ open: false, select: null }),
          onKeyDown: ({ event }) => {
            const { items, index, select } = state;
            if (event.key === "Escape") {
              set({ open: false });
              return true;
            }
            if (!items.length) return false;
            if (event.key === "ArrowDown") return set({ index: (index + 1) % items.length }), true;
            if (event.key === "ArrowUp") return set({ index: (index - 1 + items.length) % items.length }), true;
            if (event.key === "Enter" || event.key === "Tab") {
              select?.(items[index]);
              return true;
            }
            return false;
          },
        }),
      }),
    ];
  },
});
