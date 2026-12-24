"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const EVERY_MS = 5_000;
const MAX_TIMES = 36;

/** Reloads the data of the page while something is being computed on the server, for 3 minutes at most. */
export function useRefreshWhile(pending: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!pending) return;
    let times = 0;
    const timer = window.setInterval(() => {
      if (++times > MAX_TIMES) window.clearInterval(timer);
      else if (document.visibilityState === "visible") router.refresh();
    }, EVERY_MS);
    return () => window.clearInterval(timer);
  }, [pending, router]);
}

export function RefreshWhile({ pending }: { pending: boolean }) {
  useRefreshWhile(pending);
  return null;
}
