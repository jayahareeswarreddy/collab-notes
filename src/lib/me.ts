"use client";

import { useEffect, useState } from "react";

export type Me = {
  user: { id: string; login: string; name: string; avatar: string | null } | null;
  providers: { github: boolean; dev: boolean };
};

/** The signed-in user (or null), plus which sign-in methods are enabled. */
export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/me")
      .then((r) => r.json())
      .then((data: Me) => alive && setMe(data))
      .catch(() => alive && setMe({ user: null, providers: { github: false, dev: false } }));
    return () => {
      alive = false;
    };
  }, []);
  return me;
}

export async function signOut() {
  await fetch("/api/auth/logout", { method: "POST" });
  window.location.reload();
}

export const signInUrl = (me: Me, next: string) =>
  me.providers.github
    ? `/api/auth/github?next=${encodeURIComponent(next)}`
    : `/api/auth/dev?login=demo&next=${encodeURIComponent(next)}`;
