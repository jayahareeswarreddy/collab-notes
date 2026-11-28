"use client";

import { useSyncExternalStore } from "react";
import { slashStore } from "./slash-command";

export default function SlashMenu() {
  const s = useSyncExternalStore(slashStore.subscribe, slashStore.get, slashStore.get);
  if (!s.open || !s.rect) return null;

  const below = s.rect.bottom + 8;
  const top = below + 320 > window.innerHeight ? Math.max(8, s.rect.top - 328) : below;

  return (
    <div
      role="listbox"
      aria-label="Insert block"
      className="menu-surface fixed z-50 max-h-80 w-64 overflow-y-auto p-1"
      style={{ top, left: Math.min(s.rect.left, window.innerWidth - 272) }}
    >
      {s.items.length === 0 ? (
        <p className="px-3 py-2 text-sm text-muted">No matching blocks</p>
      ) : (
        s.items.map((item, i) => (
          <button
            key={item.title}
            role="option"
            aria-selected={i === s.index}
            onMouseEnter={() => slashStore.setIndex(i)}
            onMouseDown={(e) => {
              e.preventDefault();
              s.select?.(item);
            }}
            className={`flex w-full flex-col items-start rounded-md px-3 py-1.5 text-left ${i === s.index ? "bg-hover" : ""}`}
          >
            <span className="text-sm font-medium">{item.title}</span>
            <span className="text-xs text-muted">{item.hint}</span>
          </button>
        ))
      )}
    </div>
  );
}
