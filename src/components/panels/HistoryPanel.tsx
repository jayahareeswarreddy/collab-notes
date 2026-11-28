"use client";

import { useCallback, useEffect, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { formatDateTime, timeAgo } from "@/lib/time";
import { PanelHeader } from "./CommentsPanel";
import { Icon } from "../Icon";

export type VersionMeta = { id: number; createdAt: number; label: string | null; author: string | null; auto: boolean };

type Props = {
  noteId: string;
  provider: HocuspocusProvider;
  canSave: boolean;
  previewId: number | null;
  onPreview: (v: VersionMeta) => void;
  onClose: () => void;
};

export default function HistoryPanel({ noteId, provider, canSave, previewId, onPreview, onClose }: Props) {
  const [versions, setVersions] = useState<VersionMeta[] | null>(null);
  const [label, setLabel] = useState("");

  const load = useCallback(() => {
    fetch(`/api/notes/${noteId}/versions`)
      .then((r) => r.json())
      .then((d: { versions?: VersionMeta[] }) => setVersions(d.versions ?? []))
      .catch(() => setVersions([]));
  }, [noteId]);

  useEffect(() => {
    load();
    const onStateless = ({ payload }: { payload: string }) => {
      try {
        if (JSON.parse(payload).type === "versions-changed") load();
      } catch {
        // not ours
      }
    };
    provider.on("stateless", onStateless);
    return () => {
      provider.off("stateless", onStateless);
    };
  }, [load, provider]);

  function save() {
    provider.sendStateless(JSON.stringify({ type: "save-version", label: label.trim() || null }));
    setLabel("");
  }

  return (
    <aside aria-label="Version history" className="flex h-full flex-col">
      <PanelHeader title="Version history" onClose={onClose} />
      {canSave && (
        <form
          className="flex gap-1.5 border-b border-line p-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
            placeholder="Name this version (optional)"
            aria-label="Version name"
            className="min-w-0 flex-1 rounded-md border border-line bg-bg px-2 text-sm outline-none focus:border-accent"
          />
          <button type="submit" className="btn-primary h-8 px-2.5 text-xs">
            <Icon name="bookmark" size={14} /> Save
          </button>
        </form>
      )}
      <div className="flex-1 overflow-y-auto p-2">
        {versions === null && <p className="p-3 text-sm text-muted">Loading…</p>}
        {versions?.length === 0 && (
          <p className="p-3 text-sm text-muted">No versions yet. Snapshots are taken automatically every 10 minutes while people edit.</p>
        )}
        <ol className="space-y-0.5">
          {versions?.map((v) => (
            <li key={v.id}>
              <button
                onClick={() => onPreview(v)}
                aria-current={v.id === previewId}
                className={`w-full rounded-md px-3 py-2 text-left hover:bg-hover ${v.id === previewId ? "bg-hover ring-1 ring-accent" : ""}`}
              >
                <span className="flex items-center gap-1.5 text-sm font-medium">
                  <Icon name={v.auto ? "clock" : "bookmark"} size={14} className="text-muted" />
                  {v.label ?? (v.auto ? "Auto-save" : "Saved version")}
                </span>
                <span className="block text-xs text-muted" title={formatDateTime(v.createdAt)}>
                  {timeAgo(v.createdAt)}
                  {v.author ? ` · ${v.author}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
