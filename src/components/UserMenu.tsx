"use client";

import { signInUrl, signOut, type Me } from "@/lib/me";
import { initials } from "@/lib/identity";
import { Icon } from "./Icon";

export default function UserMenu({ me, next }: { me: Me | null; next: string }) {
  if (!me) return <span className="size-8" />;
  if (!me.user) {
    if (!me.providers.github && !me.providers.dev) return null;
    return (
      <a href={signInUrl(me, next)} className="btn-ghost h-8 px-2.5 text-sm">
        {me.providers.github && <Icon name="github" />} Sign in
      </a>
    );
  }
  return (
    <details className="relative">
      <summary className="flex cursor-pointer list-none items-center rounded-full" aria-label={`Account: ${me.user.name}`}>
        <Avatar name={me.user.name} src={me.user.avatar} />
      </summary>
      <div className="menu-surface absolute right-0 z-40 mt-2 w-52 p-1">
        <p className="px-3 py-2 text-sm">
          <span className="block font-medium">{me.user.name}</span>
          <span className="block text-xs text-muted">@{me.user.login}</span>
        </p>
        <button onClick={signOut} className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-sm hover:bg-hover">
          <Icon name="logout" size={14} /> Sign out
        </button>
      </div>
    </details>
  );
}

export function Avatar({ name, src, color, size = 28 }: { name: string; src?: string | null; color?: string; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- remote GitHub avatars, tiny and already optimized
    return <img src={src} alt={name} width={size} height={size} className="rounded-full ring-2 ring-bg" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-label={name}
      className="grid place-items-center rounded-full text-[11px] font-semibold text-white ring-2 ring-bg"
      style={{ width: size, height: size, background: color ?? "#6e56cf" }}
    >
      {initials(name)}
    </span>
  );
}
