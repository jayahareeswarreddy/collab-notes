"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import type * as Y from "yjs";
import { addMessage, deleteThread, setResolved, type Thread } from "@/lib/threads";
import { threadRange } from "../editor/comment-mark";
import { initials, type Identity } from "@/lib/identity";
import { timeAgo } from "@/lib/time";
import { Icon } from "../Icon";

type Props = {
  editor: Editor;
  doc: Y.Doc;
  threads: Thread[];
  identity: Identity;
  canComment: boolean;
  activeId: string | null;
  draftId: string | null;
  onActivate: (id: string | null) => void;
  onClose: () => void;
};

export default function CommentsPanel({ editor, doc, threads, identity, canComment, activeId, draftId, onActivate, onClose }: Props) {
  const [showResolved, setShowResolved] = useState(false);
  const open = threads.filter((t) => !t.resolved);
  const resolved = threads.filter((t) => t.resolved);

  function jumpTo(id: string) {
    onActivate(id);
    const range = threadRange(editor, id);
    if (!range) return;
    editor.chain().setTextSelection(range).scrollIntoView().run();
  }

  return (
    <aside aria-label="Comments" className="flex h-full flex-col">
      <PanelHeader title={`Comments${open.length ? ` · ${open.length}` : ""}`} onClose={onClose} />
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {open.length === 0 && (
          <p className="px-1 py-6 text-center text-sm text-muted">
            {canComment ? "Select some text and click the comment button to start a discussion." : "No comments yet."}
          </p>
        )}
        {open.map((t) => (
          <ThreadCard
            key={t.id}
            thread={t}
            editor={editor}
            doc={doc}
            identity={identity}
            canComment={canComment}
            active={t.id === activeId}
            autoFocus={t.id === draftId}
            onJump={() => jumpTo(t.id)}
          />
        ))}
        {resolved.length > 0 && (
          <div className="pt-2">
            <button onClick={() => setShowResolved((v) => !v)} className="px-1 text-xs font-medium text-muted hover:text-fg">
              {showResolved ? "Hide" : "Show"} {resolved.length} resolved
            </button>
            {showResolved && (
              <div className="mt-2 space-y-3 opacity-75">
                {resolved.map((t) => (
                  <ThreadCard key={t.id} thread={t} editor={editor} doc={doc} identity={identity} canComment={canComment} active={false} autoFocus={false} onJump={() => {}} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function ThreadCard({
  thread,
  editor,
  doc,
  identity,
  canComment,
  active,
  autoFocus,
  onJump,
}: {
  thread: Thread;
  editor: Editor;
  doc: Y.Doc;
  identity: Identity;
  canComment: boolean;
  active: boolean;
  autoFocus: boolean;
  onJump: () => void;
}) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const empty = thread.messages.length === 0;

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  function send() {
    const body = text.trim();
    if (!body) return;
    addMessage(doc, thread.id, { author: identity.name, color: identity.color, text: body });
    setText("");
  }

  function remove() {
    editor.chain().unsetComment(thread.id).run();
    deleteThread(doc, thread.id);
  }

  function toggleResolved() {
    setResolved(doc, thread.id, !thread.resolved);
    // Resolved threads stop highlighting text; reopening can't re-anchor, so it stays in the list.
    if (!thread.resolved) editor.chain().unsetComment(thread.id).run();
  }

  return (
    <div
      data-thread-card={thread.id}
      className={`rounded-lg border bg-surface p-3 shadow-sm transition-colors ${active ? "border-accent" : "border-line"}`}
    >
      <button onClick={onJump} className="mb-2 block w-full truncate border-l-2 border-amber-400 pl-2 text-left text-xs text-muted hover:text-fg">
        {thread.quote || "(text was removed)"}
      </button>

      <ul className="space-y-2.5">
        {thread.messages.map((m) => (
          <li key={m.id} className="flex gap-2">
            <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white" style={{ background: m.color }}>
              {initials(m.author)}
            </span>
            <div className="min-w-0">
              <p className="text-xs">
                <span className="font-semibold">{m.author}</span> <span className="text-muted">· {timeAgo(m.at)}</span>
              </p>
              <p className="text-sm break-words whitespace-pre-wrap">{m.text}</p>
            </div>
          </li>
        ))}
      </ul>

      {canComment && !thread.resolved && (
        <form
          className="mt-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <textarea
            ref={ref}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
              if (e.key === "Escape" && empty) remove();
            }}
            rows={empty ? 2 : 1}
            placeholder={empty ? "Add a comment…" : "Reply…"}
            aria-label={empty ? "Comment" : "Reply"}
            className="w-full resize-none rounded-md border border-line bg-bg px-2 py-1.5 text-sm outline-none focus:border-accent"
          />
          <div className="mt-1.5 flex items-center gap-1.5">
            <button type="submit" disabled={!text.trim()} className="btn-primary h-7 px-2.5 text-xs">
              {empty ? "Comment" : "Reply"}
            </button>
            {empty ? (
              <button type="button" onClick={remove} className="btn-ghost h-7 px-2 text-xs">
                Cancel
              </button>
            ) : (
              <button type="button" onClick={toggleResolved} className="btn-ghost ml-auto h-7 px-2 text-xs">
                <Icon name="check" size={14} /> Resolve
              </button>
            )}
          </div>
        </form>
      )}

      {thread.resolved && canComment && (
        <div className="mt-2 flex gap-1.5">
          <button onClick={toggleResolved} className="btn-ghost h-7 px-2 text-xs">Reopen</button>
          <button onClick={remove} className="btn-ghost h-7 px-2 text-xs">Delete</button>
        </div>
      )}
    </div>
  );
}

export function PanelHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4">
      <h2 className="text-sm font-semibold">{title}</h2>
      <button onClick={onClose} aria-label="Close panel" className="grid size-7 place-items-center rounded-md hover:bg-hover">
        <Icon name="close" />
      </button>
    </div>
  );
}
