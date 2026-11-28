"use client";

import { useEffect, useState } from "react";
import * as Y from "yjs";

/**
 * Comment threads live in the same Y.Doc as the note, so they sync in real
 * time and work offline. Each thread is a Y.Map; its messages are a Y.Array,
 * so two people replying at once both get their message in.
 */
export type Message = { id: string; author: string; color: string; text: string; at: number };
export type Thread = { id: string; quote: string; createdAt: number; resolved: boolean; messages: Message[] };

const threadsOf = (doc: Y.Doc) => doc.getMap<Y.Map<unknown>>("threads");
const uid = () => Math.random().toString(36).slice(2, 12);

function snapshot(doc: Y.Doc): Thread[] {
  const list: Thread[] = [];
  threadsOf(doc).forEach((t, id) => {
    const messages = (t.get("messages") as Y.Array<Message> | undefined)?.toArray() ?? [];
    list.push({
      id,
      quote: String(t.get("quote") ?? ""),
      createdAt: Number(t.get("createdAt") ?? 0),
      resolved: !!t.get("resolved"),
      messages,
    });
  });
  return list.sort((a, b) => a.createdAt - b.createdAt);
}

export function useThreads(doc: Y.Doc) {
  const [threads, setThreads] = useState<Thread[]>(() => snapshot(doc));
  useEffect(() => {
    const map = threadsOf(doc);
    const update = () => setThreads(snapshot(doc));
    map.observeDeep(update);
    return () => map.unobserveDeep(update);
  }, [doc]);
  return threads;
}

export function createThread(doc: Y.Doc, quote: string) {
  const id = uid();
  doc.transact(() => {
    const t = new Y.Map<unknown>();
    t.set("quote", quote.slice(0, 280));
    t.set("createdAt", Date.now());
    t.set("resolved", false);
    t.set("messages", new Y.Array<Message>());
    threadsOf(doc).set(id, t);
  });
  return id;
}

export function addMessage(doc: Y.Doc, threadId: string, msg: Omit<Message, "id" | "at">) {
  const t = threadsOf(doc).get(threadId);
  (t?.get("messages") as Y.Array<Message> | undefined)?.push([{ ...msg, id: uid(), at: Date.now() }]);
}

export function setResolved(doc: Y.Doc, threadId: string, resolved: boolean) {
  threadsOf(doc).get(threadId)?.set("resolved", resolved);
}

export function deleteThread(doc: Y.Doc, threadId: string) {
  threadsOf(doc).delete(threadId);
}
