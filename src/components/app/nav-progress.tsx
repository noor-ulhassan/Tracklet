"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const START = "tracklet:nav-start";

/** Call before a router.push so the top bar shows straight away, as it does for links. */
export function startNavProgress() {
  window.dispatchEvent(new Event(START));
}

/** router.push with the top loading bar. */
export function navigate(router: { push: (href: string) => void }, href: string) {
  if (href !== window.location.pathname + window.location.search) startNavProgress();
  router.push(href);
}

/** Leaves a page that was just deleted, and reloads what the lists show. */
export function leaveDeleted(router: { push: (href: string) => void; refresh: () => void }, href: string) {
  navigate(router, href);
  router.refresh();
}

/** Thin bar across the top that shows a page is loading after you click a link. */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 0);
    return () => clearTimeout(t);
  }, [pathname, search]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setLoading(true);
    };
    const onStart = () => setLoading(true);
    document.addEventListener("click", onClick);
    window.addEventListener(START, onStart);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener(START, onStart);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden"
      style={{ opacity: loading ? 1 : 0, transition: "opacity 200ms" }}
    >
      <div className={loading ? "h-full w-full origin-left animate-[nav-load_8s_cubic-bezier(0.1,0.6,0.2,1)_forwards] bg-pine" : "h-full w-0"} />
    </div>
  );
}

export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
