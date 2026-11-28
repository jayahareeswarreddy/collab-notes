"use client";

import { useEffect, useRef, useState } from "react";
import type * as Y from "yjs";

/**
 * A plain textarea bound to a Y.Text, so the title is co-edited like the body.
 * Local edits are applied as a minimal diff; remote edits keep the caret in place.
 */
export default function TitleInput({
  ytext,
  editable,
  onEnter,
  onFocusChange,
}: {
  ytext: Y.Text;
  editable: boolean;
  onEnter: () => void;
  onFocusChange?: (focused: boolean) => void;
}) {
  const [value, setValue] = useState(() => ytext.toString());
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const observer = (_e: Y.YTextEvent, tr: Y.Transaction) => {
      const el = ref.current;
      const next = ytext.toString();
      if (tr.local || !el || document.activeElement !== el) return setValue(next);
      // Shift the caret by however much text was inserted/removed before it.
      const caret = el.selectionStart;
      let shift = 0;
      let index = 0;
      for (const d of _e.delta) {
        if (index > caret) break;
        if (d.retain) index += d.retain;
        else if (typeof d.insert === "string") shift += d.insert.length;
        else if (d.delete) shift -= Math.min(d.delete, caret - index);
      }
      setValue(next);
      requestAnimationFrame(() => el.setSelectionRange(caret + shift, caret + shift));
    };
    ytext.observe(observer);
    return () => ytext.unobserve(observer);
  }, [ytext]);

  // Grow with content instead of scrolling.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  function onChange(next: string) {
    next = next.replace(/\n/g, " ");
    const prev = ytext.toString();
    let start = 0;
    while (start < prev.length && start < next.length && prev[start] === next[start]) start++;
    let endPrev = prev.length;
    let endNext = next.length;
    while (endPrev > start && endNext > start && prev[endPrev - 1] === next[endNext - 1]) {
      endPrev--;
      endNext--;
    }
    ytext.doc!.transact(() => {
      if (endPrev > start) ytext.delete(start, endPrev - start);
      if (endNext > start) ytext.insert(start, next.slice(start, endNext));
    });
    setValue(next);
  }

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      readOnly={!editable}
      maxLength={200}
      aria-label="Note title"
      placeholder="Untitled"
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => editable && onFocusChange?.(true)}
      onBlur={() => onFocusChange?.(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || (e.key === "ArrowDown" && e.currentTarget.selectionStart === value.length)) {
          e.preventDefault();
          onEnter();
        }
      }}
      className="w-full resize-none overflow-hidden bg-transparent focus-visible:outline-none text-[2.5rem] leading-tight font-bold tracking-tight outline-none placeholder:text-faint"
    />
  );
}
