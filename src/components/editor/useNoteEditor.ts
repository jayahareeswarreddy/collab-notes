"use client";

import { useEffect } from "react";
import { useEditor } from "@tiptap/react";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import type { Identity } from "@/lib/identity";
import { contentExtensions } from "./extensions";
import { SlashCommand } from "./slash-command";

/** Remote cursor with a name tag; data-sid lets "follow" mode find it. */
function renderCaret(user: Record<string, string>) {
  const caret = document.createElement("span");
  caret.className = "collaboration-carets__caret";
  caret.style.borderColor = user.color;
  caret.dataset.sid = user.sid;
  const label = document.createElement("span");
  label.className = "collaboration-carets__label";
  label.style.backgroundColor = user.color;
  label.textContent = user.name;
  caret.append(label);
  return caret;
}

export function useNoteEditor(provider: HocuspocusProvider, identity: Identity, editable: boolean) {
  const editor = useEditor(
    {
      immediatelyRender: false,
      editable,
      extensions: [
        ...contentExtensions({ collaborative: true }),
        SlashCommand,
        Collaboration.configure({ document: provider.document }),
        CollaborationCaret.configure({ provider, user: identity, render: renderCaret }),
      ],
      editorProps: {
        attributes: { class: "prose-note focus:outline-none", "aria-label": "Note body", spellcheck: "true" },
      },
    },
    [provider],
  );

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  // Rename or sign-in changes the cursor label without rebuilding the editor.
  useEffect(() => {
    editor?.commands.updateUser(identity);
  }, [editor, identity]);

  return editor;
}
