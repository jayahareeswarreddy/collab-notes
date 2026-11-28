import { Mark, mergeAttributes, type Editor } from "@tiptap/core";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    comment: {
      setComment: (threadId: string) => ReturnType;
      unsetComment: (threadId: string) => ReturnType;
    };
  }
}

/**
 * Highlights the text a comment thread is attached to. The thread itself
 * (messages, resolved state) lives in a Y.Map next to the document, so the
 * mark only stores the thread ID.
 */
export const CommentMark = Mark.create({
  name: "comment",
  inclusive: false,
  excludes: "", // overlapping threads are allowed

  addAttributes() {
    return {
      threadId: {
        default: null,
        parseHTML: (el) => el.getAttribute("data-thread"),
        renderHTML: (attrs) => ({ "data-thread": attrs.threadId }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-thread]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { class: "comment-mark" }), 0];
  },

  // Comments are not part of the Markdown export.
  renderMarkdown: (node, h) => h.renderChildren(node),

  addCommands() {
    return {
      setComment:
        (threadId) =>
        ({ commands }) =>
          commands.setMark(this.name, { threadId }),
      unsetComment:
        (threadId) =>
        ({ tr, dispatch }) => {
          tr.doc.descendants((node, pos) => {
            for (const mark of node.marks) {
              if (mark.type.name === this.name && mark.attrs.threadId === threadId) {
                tr.removeMark(pos, pos + node.nodeSize, mark);
              }
            }
          });
          dispatch?.(tr);
          return true;
        },
    };
  },
});

/** Document range covered by a thread, or null if its text was deleted. */
export function threadRange(editor: Editor, threadId: string) {
  let from = -1;
  let to = -1;
  editor.state.doc.descendants((node, pos) => {
    if (node.marks.some((m) => m.type.name === "comment" && m.attrs.threadId === threadId)) {
      if (from === -1) from = pos;
      to = pos + node.nodeSize;
    }
  });
  return from === -1 ? null : { from, to };
}

/** Thread IDs at the current cursor position. */
export function threadsAtSelection(editor: Editor): string[] {
  const { $from } = editor.state.selection;
  const marks = [...$from.marks(), ...($from.nodeAfter?.marks ?? [])];
  return [...new Set(marks.filter((m) => m.type.name === "comment").map((m) => m.attrs.threadId as string))];
}
