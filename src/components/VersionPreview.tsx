"use client";

import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { contentExtensions } from "./editor/extensions";
import { formatDateTime } from "@/lib/time";
import type { VersionMeta } from "./panels/HistoryPanel";
import { Icon } from "./Icon";

export type Preview = { version: VersionMeta; title: string; content: JSONContent };

/** Read-only rendering of an old snapshot, with restore and exit actions. */
export default function VersionPreview({ preview, canRestore, onRestore, onExit }: { preview: Preview; canRestore: boolean; onRestore: () => void; onExit: () => void }) {
  const editor = useEditor(
    {
      immediatelyRender: false,
      editable: false,
      extensions: contentExtensions({ collaborative: false }),
      content: preview.content,
      editorProps: { attributes: { class: "prose-note" } },
    },
    [preview.version.id],
  );
  const v = preview.version;

  return (
    <div>
      <div className="sticky top-14 z-10 mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm">
        <Icon name="history" />
        <span className="mr-auto">
          Viewing <strong>{v.label ?? (v.auto ? "auto-save" : "saved version")}</strong> from {formatDateTime(v.createdAt)}
        </span>
        {canRestore && (
          <button onClick={onRestore} className="btn-primary h-8 px-3 text-sm">
            <Icon name="restore" size={14} /> Restore this version
          </button>
        )}
        <button onClick={onExit} className="btn-ghost h-8 px-3 text-sm">
          Back to current
        </button>
      </div>
      <h1 className="mb-4 text-[2.5rem] leading-tight font-bold tracking-tight">{preview.title || <span className="text-faint">Untitled</span>}</h1>
      <EditorContent editor={editor} />
    </div>
  );
}
