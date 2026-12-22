"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = window.setInterval(() => {
      router.refresh();
    }, Math.max(1, seconds) * 1000);
    return () => window.clearInterval(id);
  }, [router, seconds]);
  return null;
}
