"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";

/** Where to go once signed in, from "?next=" in the address. */
export function nextFromAddress() {
  return safeNext(new URLSearchParams(window.location.search).get("next") ?? undefined);
}

/**
 * Opens the app after signing in. A full load, so pages kept in the browser from
 * an earlier session or another account are never shown.
 */
export function openApp(path: string) {
  window.location.assign(path);
}

/**
 * The sign-in pages are the same for everyone, so they are served ready-made. Someone who is
 * already signed in is moved on from here instead of making every visitor wait for that check.
 */
export function SkipIfSignedIn() {
  useEffect(() => {
    let live = true;
    void authClient.getSession({ query: { disableCookieCache: true } }).then(({ data }) => {
      if (live && data) window.location.replace(nextFromAddress());
    });
    return () => {
      live = false;
    };
  }, []);
  return null;
}

export function ResetNotice() {
  if (!useSearchParams().get("reset")) return null;
  return <p className="mb-5 rounded-lg bg-mint px-3 py-2.5 text-sm text-mint-ink">Password changed. Sign in with the new one.</p>;
}

/** Link between sign in and sign up that keeps "?next=". */
export function SwitchLink({ href, children }: { href: string; children: string }) {
  const next = useSearchParams().get("next");
  return (
    <Link href={next ? `${href}?next=${encodeURIComponent(safeNext(next))}` : href} className="font-medium text-pine hover:underline">
      {children}
    </Link>
  );
}
