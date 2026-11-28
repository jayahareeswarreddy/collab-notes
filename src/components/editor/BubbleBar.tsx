"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { Icon, type IconName } from "../Icon";

/** Floating formatting bar shown over a text selection. */
export default function BubbleBar({ editor, onComment }: { editor: Editor; onComment: (() => void) | null }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      highlight: e.isActive("highlight"),
      link: e.isActive("link"),
    }),
  });

  function toggleLink() {
    if (s.link) return editor.chain().focus().unsetLink().run();
    const href = window.prompt("Link URL", "https://")?.trim();
    if (href && /^(https?:|mailto:)/i.test(href)) editor.chain().focus().setLink({ href }).run();
  }

  const buttons: { icon: IconName | "link"; label: string; active?: boolean; run: () => void }[] = [
    { icon: "bold", label: "Bold", active: s.bold, run: () => editor.chain().focus().toggleBold().run() },
    { icon: "italic", label: "Italic", active: s.italic, run: () => editor.chain().focus().toggleItalic().run() },
    { icon: "strike", label: "Strikethrough", active: s.strike, run: () => editor.chain().focus().toggleStrike().run() },
    { icon: "code", label: "Inline code", active: s.code, run: () => editor.chain().focus().toggleCode().run() },
    { icon: "highlight", label: "Highlight", active: s.highlight, run: () => editor.chain().focus().toggleHighlight().run() },
    { icon: "link", label: s.link ? "Remove link" : "Add link", active: s.link, run: toggleLink },
  ];

  return (
    <BubbleMenu
      editor={editor}
      options={{ placement: "top", offset: 8 }}
      shouldShow={({ editor: e, from, to }) => from !== to && e.isEditable && !e.isActive("codeBlock")}
      className="menu-surface flex items-center gap-0.5 p-1"
    >
      {buttons.map((b) => (
        <button
          key={b.label}
          title={b.label}
          aria-label={b.label}
          aria-pressed={b.active}
          onMouseDown={(e) => e.preventDefault()}
          onClick={b.run}
          className={`grid size-8 place-items-center rounded-md hover:bg-hover ${b.active ? "text-accent" : ""}`}
        >
          {b.icon === "link" ? <span className="text-xs font-semibold underline">link</span> : <Icon name={b.icon} />}
        </button>
      ))}
      {onComment && (
        <>
          <span className="mx-0.5 h-5 w-px bg-line" />
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={onComment}
            className="flex h-8 items-center gap-1.5 rounded-md px-2 text-sm hover:bg-hover"
          >
            <Icon name="commentAdd" /> Comment
          </button>
        </>
      )}
    </BubbleMenu>
  );
}
