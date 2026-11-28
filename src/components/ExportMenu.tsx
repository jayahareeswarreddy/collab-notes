"use client";

import { useRef } from "react";
import type { Editor } from "@tiptap/react";
import { Icon } from "./Icon";

export function toMarkdown(editor: Editor, title: string) {
  const body = editor.getMarkdown().trim();
  return `${title ? `# ${title}\n\n` : ""}${body}\n`;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "note";

export default function ExportMenu({ editor, title }: { editor: Editor; title: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = () => ref.current?.removeAttribute("open");

  function downloadMarkdown() {
    const blob = new Blob([toMarkdown(editor, title)], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${slug(title)}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    close();
  }

  return (
    <details ref={ref} className="relative">
      <summary className="grid size-8 cursor-pointer list-none place-items-center rounded-md hover:bg-hover" title="Export" aria-label="Export">
        <Icon name="download" />
      </summary>
      <div className="menu-surface absolute right-0 z-40 mt-2 w-56 p-1">
        <button onClick={downloadMarkdown} className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-sm hover:bg-hover">
          <Icon name="file" size={14} /> Download Markdown
        </button>
        <button
          onClick={() => {
            close();
            window.print();
          }}
          className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-sm hover:bg-hover"
        >
          <Icon name="print" size={14} /> Print / Save as PDF
        </button>
      </div>
    </details>
  );
}
