"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";

function formatRemaining(ms: number) {
  if (ms <= 0) {
    return "Expired";
  }

  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function Countdown({ expiresAt }: { expiresAt: string }) {
  const target = useMemo(() => new Date(expiresAt).getTime(), [expiresAt]);
  const [remaining, setRemaining] = useState(() => target - Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining(target - Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, [target]);

  const variant = remaining <= 0 ? "danger" : remaining <= 30_000 ? "warning" : "default";

  return <Badge variant={variant}>{formatRemaining(remaining)}</Badge>;
}
