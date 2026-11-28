import {
  Undo2, Redo2, Heading1, Heading2, Heading3, Bold, Italic, Strikethrough, Code, Highlighter, List, ListOrdered,
  ListTodo, Quote, SquareCode, Table, Minus, BetweenHorizontalEnd, BetweenVerticalEnd, Rows3, Columns3, Trash2,
  MessageSquare, MessageSquarePlus, History, Share2, Download, Sun, Moon, X, Check, Lock, Eye, Pencil, Users, Plus,
  LogOut, Printer, Send, FileText, Clock, CornerUpLeft, Bookmark, Crosshair, type LucideIcon,
} from "lucide-react";

const ICONS = {
  undo: Undo2, redo: Redo2, h1: Heading1, h2: Heading2, h3: Heading3, bold: Bold, italic: Italic,
  strike: Strikethrough, code: Code, highlight: Highlighter, list: List, listOrdered: ListOrdered, task: ListTodo,
  quote: Quote, codeBlock: SquareCode, table: Table, divider: Minus, rowAdd: BetweenHorizontalEnd,
  colAdd: BetweenVerticalEnd, rowDel: Rows3, colDel: Columns3, trash: Trash2, comment: MessageSquare,
  commentAdd: MessageSquarePlus, history: History, share: Share2, download: Download, sun: Sun, moon: Moon, close: X,
  check: Check, lock: Lock, eye: Eye, edit: Pencil, users: Users, plus: Plus, logout: LogOut, print: Printer,
  send: Send, file: FileText, clock: Clock, restore: CornerUpLeft, bookmark: Bookmark, follow: Crosshair,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS | "github";

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  if (name === "github") {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
      </svg>
    );
  }
  const C = ICONS[name];
  return <C size={size} strokeWidth={1.75} aria-hidden="true" className={className} />;
}
