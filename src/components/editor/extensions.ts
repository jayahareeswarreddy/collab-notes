import type { AnyExtension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Highlight from "@tiptap/extension-highlight";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import { createLowlight, common } from "lowlight";
import { CommentMark } from "./comment-mark";

const lowlight = createLowlight(common);

/** Content extensions shared by the live editor and the read-only version preview. */
export function contentExtensions(opts: { collaborative: boolean }): AnyExtension[] {
  return [
    StarterKit.configure({
      codeBlock: false, // replaced by the highlighted version
      undoRedo: opts.collaborative ? false : undefined, // Yjs owns history when collaborating
      link: { openOnClick: false, autolink: true },
    }),
    CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }), // null = auto-detect
    TaskList,
    TaskItem.configure({ nested: true }),
    TableKit.configure({ table: { resizable: false } }),
    Highlight,
    CommentMark,
    CharacterCount,
    Markdown,
    Placeholder.configure({
      placeholder: ({ node }) => (node.type.name === "heading" ? "Heading" : "Write something, or type “/” for commands…"),
    }),
  ];
}
