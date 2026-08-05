"use client";
import { useState, useEffect } from "react";

function format(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

export default function TimeAgo({ ts }: { ts: number }) {
  const [now, setNow] = useState(ts);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  return <span>{format(now - ts)}</span>;
}
