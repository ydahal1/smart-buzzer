"use client";

import { useEffect, useState } from "react";

interface SystemVolumeState {
  volume: number;
  muted: boolean;
}

export default function SystemVolume() {
  const [systemVolume, setSystemVolume] =
    useState<SystemVolumeState | null>(null);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const response = await fetch("/api/system-volume", {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("System volume unavailable");
        const data = (await response.json()) as SystemVolumeState;
        if (active) setSystemVolume(data);
      } catch {
        if (active) setSystemVolume(null);
      }
    };

    void refresh();
    const interval = window.setInterval(refresh, 3_000);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  const volume = systemVolume?.volume ?? 0;
  const muted = systemVolume?.muted ?? false;

  return (
    <div className="mb-3 border-t border-[#2b2f45] pt-3">
      <div
        className="flex items-center justify-between gap-3 text-sm font-medium text-slate-100"
        role="meter"
        aria-label="Windows system volume"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={systemVolume ? volume : undefined}
        aria-valuetext={muted ? "Muted" : `${volume} percent`}
      >
        <span>System volume</span>
        <span className="tabular-nums text-slate-400">
          {systemVolume ? (muted ? "Muted" : `${volume}%`) : "Unavailable"}
        </span>
      </div>
    </div>
  );
}
