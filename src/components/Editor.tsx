"use client";

import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import CollaborationCaret from "@tiptap/extension-collaboration-caret";
import Placeholder from "@tiptap/extension-placeholder";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import type { Identity } from "@/lib/identity";

export default function Editor({ provider, identity }: { provider: HocuspocusProvider; identity: Identity }) {
  const editor = useEditor(
    {
      immediatelyRender: false,
      extensions: [
        // Yjs owns history, so turn off the default undo/redo.
        StarterKit.configure({ undoRedo: false }),
        Collaboration.configure({ document: provider.document }),
        CollaborationCaret.configure({ provider, user: identity }),
        Placeholder.configure({ placeholder: "Start typing… then share the link to write together." }),
      ],
      editorProps: { attributes: { class: "prose-note focus:outline-none" } },
    },
    [provider],
  );

  // Rename without rebuilding the editor.
  useEffect(() => {
    editor?.commands.updateUser(identity);
  }, [editor, identity]);

  return <EditorContent editor={editor} />;
}
