"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { Icon, type IconName } from "../Icon";

type Btn = { icon: IconName; label: string; active?: boolean; disabled?: boolean; onClick: () => void };

export default function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      task: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      codeBlock: e.isActive("codeBlock"),
      table: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  const groups: Btn[][] = [
    [
      { icon: "undo", label: "Undo (Ctrl+Z)", disabled: !s.canUndo, onClick: () => c().undo().run() },
      { icon: "redo", label: "Redo (Ctrl+Shift+Z)", disabled: !s.canRedo, onClick: () => c().redo().run() },
    ],
    [
      { icon: "h1", label: "Heading 1", active: s.h1, onClick: () => c().toggleHeading({ level: 1 }).run() },
      { icon: "h2", label: "Heading 2", active: s.h2, onClick: () => c().toggleHeading({ level: 2 }).run() },
      { icon: "h3", label: "Heading 3", active: s.h3, onClick: () => c().toggleHeading({ level: 3 }).run() },
    ],
    [
      { icon: "bold", label: "Bold (Ctrl+B)", active: s.bold, onClick: () => c().toggleBold().run() },
      { icon: "italic", label: "Italic (Ctrl+I)", active: s.italic, onClick: () => c().toggleItalic().run() },
      { icon: "strike", label: "Strikethrough", active: s.strike, onClick: () => c().toggleStrike().run() },
      { icon: "code", label: "Inline code", active: s.code, onClick: () => c().toggleCode().run() },
      { icon: "highlight", label: "Highlight", active: s.highlight, onClick: () => c().toggleHighlight().run() },
    ],
    [
      { icon: "list", label: "Bullet list", active: s.bullet, onClick: () => c().toggleBulletList().run() },
      { icon: "listOrdered", label: "Numbered list", active: s.ordered, onClick: () => c().toggleOrderedList().run() },
      { icon: "task", label: "To-do list", active: s.task, onClick: () => c().toggleTaskList().run() },
      { icon: "quote", label: "Quote", active: s.quote, onClick: () => c().toggleBlockquote().run() },
      { icon: "codeBlock", label: "Code block", active: s.codeBlock, onClick: () => c().toggleCodeBlock().run() },
      { icon: "table", label: "Insert table", active: s.table, onClick: () => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
      { icon: "divider", label: "Divider", onClick: () => c().setHorizontalRule().run() },
    ],
  ];

  const tableGroup: Btn[] = s.table
    ? [
        { icon: "rowAdd", label: "Add row below", onClick: () => c().addRowAfter().run() },
        { icon: "colAdd", label: "Add column right", onClick: () => c().addColumnAfter().run() },
        { icon: "rowDel", label: "Delete row", onClick: () => c().deleteRow().run() },
        { icon: "colDel", label: "Delete column", onClick: () => c().deleteColumn().run() },
        { icon: "trash", label: "Delete table", onClick: () => c().deleteTable().run() },
      ]
    : [];

  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5">
      {[...groups, ...(tableGroup.length ? [tableGroup] : [])].map((group, gi) => (
        <div key={gi} className="flex items-center gap-0.5 border-line pr-1.5 not-last:mr-1 not-last:border-r">
          {group.map((b) => (
            <button
              key={b.label}
              type="button"
              title={b.label}
              aria-label={b.label}
              aria-pressed={b.active}
              disabled={b.disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={b.onClick}
              className={`grid size-8 place-items-center rounded-md transition-colors hover:bg-hover disabled:opacity-30 disabled:hover:bg-transparent ${b.active ? "bg-hover text-accent" : ""}`}
            >
              <Icon name={b.icon} />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
