"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as Y from "yjs";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { EditorContent, useEditorState, type Editor } from "@tiptap/react";
import { yXmlFragmentToProsemirrorJSON } from "@tiptap/y-tiptap";
import { loadIdentity, saveIdentity, type Identity } from "@/lib/identity";
import { useMe, signInUrl, type Me } from "@/lib/me";
import { forgetNote, rememberNote } from "@/lib/recent";
import { createThread, useThreads } from "@/lib/threads";
import { useNoteEditor } from "./editor/useNoteEditor";
import { threadsAtSelection } from "./editor/comment-mark";
import Toolbar from "./editor/Toolbar";
import BubbleBar from "./editor/BubbleBar";
import SlashMenu from "./editor/SlashMenu";
import TitleInput from "./editor/TitleInput";
import CommentsPanel from "./panels/CommentsPanel";
import HistoryPanel, { type VersionMeta } from "./panels/HistoryPanel";
import ShareDialog, { type NoteMeta } from "./ShareDialog";
import VersionPreview, { type Preview } from "./VersionPreview";
import ExportMenu from "./ExportMenu";
import ThemeToggle from "./ThemeToggle";
import UserMenu, { Avatar } from "./UserMenu";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

type LoadState = { kind: "loading" } | { kind: "ready"; meta: NoteMeta } | { kind: "error"; status: number };

export default function NoteRoom({ id }: { id: string }) {
  const me = useMe();
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  const loadMeta = useCallback(async () => {
    const res = await fetch(`/api/notes/${id}`).catch(() => null);
    if (!res) return;
    if (res.ok) {
      const meta = (await res.json()) as NoteMeta;
      setState((s) => (s.kind === "ready" && JSON.stringify(s.meta) === JSON.stringify(meta) ? s : { kind: "ready", meta }));
    } else {
      if (res.status === 404) forgetNote(id);
      setState({ kind: "error", status: res.status });
    }
  }, [id]);

  useEffect(() => {
    let alive = true;
    fetch(`/api/notes/${id}`)
      .then(async (res) => {
        if (!alive) return;
        if (res.ok) setState({ kind: "ready", meta: (await res.json()) as NoteMeta });
        else {
          if (res.status === 404) forgetNote(id); // don't keep offering a dead link on the home page
          setState({ kind: "error", status: res.status });
        }
      })
      .catch(() => alive && setState({ kind: "error", status: 0 }));
    return () => {
      alive = false;
    };
  }, [id]);

  if (state.kind === "loading") return <Centered>Loading note…</Centered>;
  if (state.kind === "error") return <AccessError status={state.status} me={me} id={id} />;
  return <Workspace key={id} meta={state.meta} me={me} onMetaChange={(meta) => setState({ kind: "ready", meta })} reloadMeta={loadMeta} />;
}

type Status = "connecting" | "connected" | "disconnected";
type Panel = "comments" | "history" | null;
/** `field` is "title" while that person's caret is in the title box. */
type Peer = { clientId: number; user: Identity; field: "title" | null };

function Workspace({ meta, me, onMetaChange, reloadMeta }: { meta: NoteMeta; me: Me | null; onMetaChange: (m: NoteMeta) => void; reloadMeta: () => void }) {
  const noteId = meta.id;
  const canEdit = meta.access === "owner" || meta.access === "edit";

  // --- identity: signed-in name wins; color is per browser ---
  const [local, setLocal] = useState(loadIdentity);
  const identity: Identity = useMemo(
    () => (me?.user ? { ...local, name: me.user.name, avatar: me.user.avatar, uid: `user:${me.user.id}` } : local),
    [local, me],
  );

  // --- connection ---
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [unsynced, setUnsynced] = useState(0);
  const [peers, setPeers] = useState<Peer[]>([]);

  useEffect(() => {
    const doc = new Y.Doc();
    const scheme = window.location.protocol === "https:" ? "wss" : "ws";
    const p = new HocuspocusProvider({ url: `${scheme}://${window.location.host}/collab`, name: noteId, document: doc });

    p.on("status", ({ status }: { status: Status }) => setStatus(status));
    p.on("unsyncedChanges", ({ number }: { number: number }) => setUnsynced(number));
    // Sharing may have changed (the server drops connections when it does).
    p.on("synced", () => reloadMeta());
    p.on("authenticationFailed", () => reloadMeta());

    const updatePeers = () => {
      const list: Peer[] = [];
      p.awareness?.getStates().forEach((s, clientId) => {
        if (s.user?.name) list.push({ clientId, user: s.user as Identity, field: s.field === "title" ? "title" : null });
      });
      setPeers(list);
    };
    p.awareness?.on("change", updatePeers);

    // Publishing a newly created external object is the point of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(p);
    return () => {
      p.awareness?.off("change", updatePeers);
      p.destroy();
      doc.destroy();
    };
  }, [noteId, reloadMeta]);

  const [shareOpen, setShareOpen] = useState(false);

  if (!provider) return <Centered>Connecting…</Centered>;

  return (
    <Room
      provider={provider}
      meta={meta}
      me={me}
      identity={identity}
      canEdit={canEdit}
      status={status}
      unsynced={unsynced}
      peers={peers}
      shareOpen={shareOpen}
      setShareOpen={setShareOpen}
      onMetaChange={onMetaChange}
      onRename={(name) => {
        const next = { ...local, name };
        saveIdentity(next);
        setLocal(next);
      }}
    />
  );
}

function Room(props: {
  provider: HocuspocusProvider;
  meta: NoteMeta;
  me: Me | null;
  identity: Identity;
  canEdit: boolean;
  status: Status;
  unsynced: number;
  peers: Peer[];
  shareOpen: boolean;
  setShareOpen: (v: boolean) => void;
  onMetaChange: (m: NoteMeta) => void;
  onRename: (name: string) => void;
}) {
  const { provider, meta, me, identity, canEdit, status, unsynced, peers } = props;
  const doc = provider.document;
  const editor = useNoteEditor(provider, identity, canEdit);
  const titleText = useMemo(() => doc.getText("title"), [doc]);
  const title = useYText(titleText);
  const threads = useThreads(doc);

  const [panel, setPanel] = useState<Panel>(null);
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [draftThread, setDraftThread] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [followSid, setFollowSid] = useState<string | null>(null);

  // Side panels sit directly under the sticky header, whose height changes
  // with the toolbar (hidden for viewers and in preview) and wrapping.
  const [headerH, setHeaderH] = useState(56);
  const headerRef = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Tab title + "recent notes" list. Empty notes aren't remembered: they
  // aren't saved, so listing them would only lead to "Note not found" later.
  const bodyEmpty = useEditorState({ editor, selector: ({ editor: e }) => e?.isEmpty ?? true });
  useEffect(() => {
    document.title = `${title || "Untitled"} · Collab Notes`;
    if (title || !bodyEmpty) rememberNote(meta.id, title);
    else forgetNote(meta.id);
  }, [title, bodyEmpty, meta.id]);

  // Highlight the comment thread under the cursor.
  useEffect(() => {
    if (!editor) return;
    const onSel = () => {
      const ids = threadsAtSelection(editor);
      if (ids.length) {
        setActiveThread(ids[0]);
        setPanel((p) => p ?? "comments");
      }
    };
    editor.on("selectionUpdate", onSel);
    return () => {
      editor.off("selectionUpdate", onSel);
    };
  }, [editor]);

  useFollow(editor, provider, followSid, setFollowSid, peers);

  function requestComment() {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const quote = editor.state.doc.textBetween(from, to, " ");
    const id = createThread(doc, quote);
    editor.chain().focus().setComment(id).run();
    setActiveThread(id);
    setDraftThread(id);
    setPanel("comments");
  }

  async function openVersion(v: VersionMeta) {
    const res = await fetch(`/api/notes/${meta.id}/versions/${v.id}`);
    if (!res.ok) return;
    const vdoc = new Y.Doc();
    Y.applyUpdate(vdoc, new Uint8Array(await res.arrayBuffer()));
    setPreview({ version: v, title: vdoc.getText("title").toString(), content: yXmlFragmentToProsemirrorJSON(vdoc.getXmlFragment("default")) });
    vdoc.destroy();
  }

  function restore() {
    if (!editor || !preview) return;
    const name = preview.version.label ?? "an earlier version";
    // Snapshot the current state first, so a restore can itself be undone.
    provider.sendStateless(JSON.stringify({ type: "save-version", label: `Before restoring ${name}` }));
    editor.commands.setContent(preview.content);
    doc.transact(() => {
      titleText.delete(0, titleText.length);
      titleText.insert(0, preview.title);
    });
    setPreview(null);
  }

  const openThreads = threads.filter((t) => !t.resolved).length;
  const saving = status === "connected" && unsynced > 0;

  return (
    <div className="min-h-screen">
      <style>{activeThread ? `.comment-mark[data-thread="${CSS.escape(activeThread)}"]{background:var(--comment-active)}` : ""}</style>

      <header ref={headerRef} className="no-print sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-3 sm:px-4">
          <Link href="/" className="flex items-center gap-2 rounded-md px-1.5 py-1 font-semibold tracking-tight hover:bg-hover">
            <Logo /> <span className="hidden sm:inline">Collab Notes</span>
          </Link>
          <StatusPill status={status} saving={saving} readOnly={!canEdit} />

          <div className="ml-auto flex items-center gap-1">
            <Presence peers={peers} selfId={provider.awareness?.clientID} followSid={followSid} onFollow={setFollowSid} onRename={me?.user ? null : props.onRename} />
            <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
            <HeaderButton icon="comment" label="Comments" active={panel === "comments"} badge={openThreads} onClick={() => setPanel(panel === "comments" ? null : "comments")} />
            <HeaderButton icon="history" label="Version history" active={panel === "history"} onClick={() => setPanel(panel === "history" ? null : "history")} />
            {editor && <ExportMenu editor={editor} title={title} />}
            <ThemeToggle />
            <button onClick={() => props.setShareOpen(true)} className="btn-primary ml-1 h-8 px-3 text-sm">
              <Icon name={meta.linkAccess === "private" && meta.owner ? "lock" : "share"} size={14} /> Share
            </button>
            <span className="ml-1">
              <UserMenu me={me} next={`/n/${meta.id}`} />
            </span>
          </div>
        </div>
        {canEdit && editor && !preview && (
          <div className="border-t border-line px-3 py-1 sm:px-4">
            <Toolbar editor={editor} />
          </div>
        )}
      </header>

      {followSid && (
        <div className="no-print fixed bottom-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full bg-fg px-4 py-1.5 text-sm text-bg shadow-lg">
          <Icon name="follow" size={14} /> Following {peers.find((p) => p.user.sid === followSid)?.user.name ?? "…"}
          <button onClick={() => setFollowSid(null)} className="ml-1 rounded-full px-2 underline">Stop</button>
        </div>
      )}

      <div className={`transition-[padding] ${panel ? "lg:pr-80" : ""}`}>
        <main className="mx-auto w-full max-w-3xl px-5 pt-12 pb-32 sm:px-8">
          {preview ? (
            <VersionPreview preview={preview} canRestore={canEdit} onRestore={restore} onExit={() => setPreview(null)} />
          ) : (
            <>
              <TitleEditors peers={peers.filter((p) => p.field === "title" && p.clientId !== provider.awareness?.clientID)} />
              <TitleInput
                ytext={titleText}
                editable={canEdit}
                onEnter={() => editor?.commands.focus("start")}
                onFocusChange={(focused) => provider.awareness?.setLocalStateField("field", focused ? "title" : null)}
              />
              {!canEdit && (
                <p className="no-print mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <Icon name="eye" size={14} /> View only{meta.owner ? ` · owned by ${meta.owner.name}` : ""}
                </p>
              )}
              <div className="mt-4">
                <EditorContent editor={editor} />
              </div>
              {editor && <BubbleBar editor={editor} onComment={canEdit ? requestComment : null} />}
              <SlashMenu />
            </>
          )}
        </main>
      </div>

      {panel && editor && (
        <div style={{ top: headerH }} className="no-print fixed right-0 bottom-0 z-20 w-full border-l border-line bg-bg shadow-xl sm:w-80 lg:shadow-none">
          {panel === "comments" ? (
            <CommentsPanel
              editor={editor}
              doc={doc}
              threads={threads}
              identity={identity}
              canComment={canEdit}
              activeId={activeThread}
              draftId={draftThread}
              onActivate={setActiveThread}
              onClose={() => setPanel(null)}
            />
          ) : (
            <HistoryPanel noteId={meta.id} provider={provider} canSave={canEdit} previewId={preview?.version.id ?? null} onPreview={openVersion} onClose={() => { setPanel(null); setPreview(null); }} />
          )}
        </div>
      )}

      {editor && <Footer editor={editor} />}
      {props.shareOpen && <ShareDialog meta={meta} me={me} onChange={props.onMetaChange} onClose={() => props.setShareOpen(false)} />}
    </div>
  );
}

/* ---------- small pieces ---------- */

function useYText(ytext: Y.Text) {
  const [value, setValue] = useState(() => ytext.toString());
  useEffect(() => {
    const update = () => setValue(ytext.toString());
    ytext.observe(update);
    return () => ytext.unobserve(update);
  }, [ytext]);
  return value.trim();
}

/** Keep a collaborator's cursor on screen until the local user takes over. */
function useFollow(editor: Editor | null, provider: HocuspocusProvider, sid: string | null, setSid: (s: string | null) => void, peers: Peer[]) {
  useEffect(() => {
    if (!sid || !editor) return;
    if (!peers.some((p) => p.user.sid === sid)) {
      setSid(null);
      return;
    }
    let frame = 0;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = document.querySelector(`.collaboration-carets__caret[data-sid="${CSS.escape(sid)}"]`);
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top < 140 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    };
    const stop = () => setSid(null);
    reveal();
    provider.awareness?.on("change", reveal);
    editor.on("update", reveal);
    const dom = editor.view.dom;
    dom.addEventListener("keydown", stop);
    dom.addEventListener("pointerdown", stop);
    return () => {
      cancelAnimationFrame(frame);
      provider.awareness?.off("change", reveal);
      editor.off("update", reveal);
      dom.removeEventListener("keydown", stop);
      dom.removeEventListener("pointerdown", stop);
    };
  }, [sid, editor, provider, peers, setSid]);
}

function Presence({ peers, selfId, followSid, onFollow, onRename }: { peers: Peer[]; selfId?: number; followSid: string | null; onFollow: (sid: string | null) => void; onRename: ((name: string) => void) | null }) {
  const self = peers.find((p) => p.clientId === selfId);
  const person = (p: Peer) => p.user.uid ?? p.user.sid;
  // One entry per person: your own other tabs and anyone's duplicate tabs collapse.
  const others = [...new Map(peers.filter((p) => !self || person(p) !== person(self)).map((p) => [person(p), p])).values()];
  const myTabs = self ? peers.filter((p) => person(p) === person(self)).length : 1;
  const shown = others.slice(0, 3);
  return (
    <div className="flex items-center gap-2">
      {/* Everyone else in the note, by name. Click someone to follow their cursor. */}
      <ul className="flex items-center gap-1" aria-label="People in this note">
        {shown.map((p) => {
          const following = followSid === p.user.sid;
          return (
            <li key={p.clientId}>
              <button
                onClick={() => onFollow(following ? null : p.user.sid)}
                title={following ? `Stop following ${p.user.name}` : `Follow ${p.user.name}'s cursor`}
                className={`flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-0.5 text-sm hover:bg-hover ${following ? "border-accent" : "border-line"}`}
              >
                <Avatar name={p.user.name} src={p.user.avatar} color={p.user.color} size={24} />
                <span className="hidden max-w-28 truncate lg:inline">{p.user.name}</span>
                <span className="size-1.5 rounded-full bg-green-500" aria-label="online" />
              </button>
            </li>
          );
        })}
        {others.length > shown.length && (
          <li
            title={others.slice(shown.length).map((p) => p.user.name).join(", ")}
            className="grid h-7 place-items-center rounded-full bg-hover px-2 text-xs font-semibold"
          >
            +{others.length - shown.length}
          </li>
        )}
      </ul>
      {self && (
        <button
          onClick={() => {
            if (!onRename) return;
            const name = window.prompt("Your display name", self.user.name)?.trim();
            if (name) onRename(name.slice(0, 32));
          }}
          disabled={!onRename}
          title={onRename ? "Change your display name" : undefined}
          className="hidden items-center gap-1.5 rounded-md px-1.5 py-1 text-sm enabled:hover:bg-hover md:flex"
        >
          <span className="size-2.5 rounded-full" style={{ background: self.user.color }} />
          {self.user.name} <span className="text-muted">(you{myTabs > 1 ? ` · ${myTabs} tabs` : ""})</span>
        </button>
      )}
    </div>
  );
}

/** The title has no in-text cursors, so name whoever is typing in it. */
function TitleEditors({ peers }: { peers: Peer[] }) {
  return (
    <div aria-live="polite" className="no-print flex h-6 items-center gap-1.5">
      {peers.map((p) => (
        <span key={p.clientId} className="rounded px-1.5 py-0.5 text-xs font-semibold text-white" style={{ background: p.user.color }}>
          {p.user.name} is editing the title
        </span>
      ))}
    </div>
  );
}

function StatusPill({ status, saving, readOnly }: { status: Status; saving: boolean; readOnly: boolean }) {
  const [dot, label] =
    status === "disconnected"
      ? ["bg-red-500", "Offline – changes sync when you reconnect"]
      : status === "connecting"
        ? ["bg-amber-400", "Connecting…"]
        : readOnly
          ? ["bg-green-500", "Live"]
          : saving
            ? ["bg-amber-400 animate-pulse", "Saving…"]
            : ["bg-green-500", "Saved"];
  return (
    <span role="status" className="flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs text-muted">
      <span className={`size-2 rounded-full ${dot}`} /> <span className="max-w-40 truncate sm:max-w-none">{label}</span>
    </span>
  );
}

function HeaderButton({ icon, label, active, badge, onClick }: { icon: "comment" | "history"; label: string; active: boolean; badge?: number; onClick: () => void }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} aria-pressed={active} className={`relative grid size-8 place-items-center rounded-md hover:bg-hover ${active ? "bg-hover text-accent" : ""}`}>
      <Icon name={icon} />
      {!!badge && <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4 font-semibold text-white">{badge}</span>}
    </button>
  );
}

function Footer({ editor }: { editor: Editor }) {
  const c = useEditorState({
    editor,
    selector: ({ editor: e }) => ({ words: e.storage.characterCount.words() as number, chars: e.storage.characterCount.characters() as number }),
  });
  return (
    <footer className="no-print fixed bottom-0 left-0 z-10 px-4 py-2 text-xs text-muted">
      {c.words.toLocaleString()} {c.words === 1 ? "word" : "words"} · {c.chars.toLocaleString()} characters
    </footer>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-screen place-items-center p-8 text-sm text-muted">{children}</div>;
}

function AccessError({ status, me, id }: { status: number; me: Me | null; id: string }) {
  const canSignIn = me && !me.user && (me.providers.github || me.providers.dev);
  const [title, body] =
    status === 404
      ? ["Note not found", "It may have been deleted, or the link is wrong."]
      : status === 401
        ? ["This note is private", "Sign in to check whether you have access."]
        : status === 403
          ? ["You don't have access", "This note is private. Ask the owner to share it with a link."]
          : ["Couldn't load this note", "Check your connection and try again."];
  return (
    <div className="grid min-h-screen place-items-center p-8">
      <div className="max-w-sm text-center">
        <Icon name={status === 404 ? "file" : "lock"} size={28} className="mx-auto mb-3 text-muted" />
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">{body}</p>
        <div className="mt-5 flex justify-center gap-2">
          {status === 401 && canSignIn && (
            <a href={signInUrl(me, `/n/${id}`)} className="btn-primary h-9 px-4 text-sm">Sign in</a>
          )}
          <Link href="/" className="btn-ghost h-9 px-4 text-sm">Go home</Link>
        </div>
      </div>
    </div>
  );
}
