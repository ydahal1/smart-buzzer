"use client";
import { useState, useEffect } from "react";
import type { PodState, BatteryInfo } from "@/hooks/useSmartBuzzer";
import BatteryBar from "./BatteryBar";
import SoundSettings from "./SoundSettings";
import SystemVolume from "./SystemVolume";
import { Switch } from "antd";
import { setBuzzSoundEnabled } from "@/lib/buzz-sound";

// A pod is considered active if seen within this many ms (3 × heartbeat interval)
const STALE_MS = 90_000;

// ── individual pod row ────────────────────────────────────────────────────────

interface RowProps {
  pod: PodState;
  isWinner: boolean;
  now: number;
  onRename: (id: string | number, name: string) => Promise<string | null>;
}

function PodRow({ pod, isWinner, now, onRename }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(pod.name);
  const [error, setError] = useState<string | null>(null);
  const [limitWarning, setLimitWarning] = useState(false);

  const finish = async () => {
    const name = draft.trim() || pod.name;
    if (name === pod.name) {
      setLimitWarning(false);
      setEditing(false);
      return;
    }
    const err = await onRename(pod.id, name);
    if (err) {
      setError(err);
    } else {
      setError(null);
      setLimitWarning(false);
      setEditing(false);
    }
  };

  // Freshness dot: green <90s, yellow <5m, dim = older / never seen
  const freshClass =
    pod.lastSeen && now - pod.lastSeen < 90_000
      ? "bg-green-500 shadow-[0_0_6px_#22c55e]"
      : pod.lastSeen && now - pod.lastSeen < 300_000
        ? "bg-yellow-500"
        : pod.lastSeen
          ? "bg-[#94a3b8]"
          : "bg-[#64748b]";

  return (
    <div
      className={`group px-4 py-3 border-b border-[#1a1a28] transition-colors ${
        isWinner ? "bg-amber-950/20" : "hover:bg-[#16161f]"
      }`}
    >
      {/* top row: freshness dot + name */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-2 h-2 rounded-full shrink-0 transition-all ${freshClass}`}
        />

        <div className="flex-1 min-w-0">
          {editing ? (
            <div>
              <input
                autoFocus
                value={draft}
                onChange={(e) => {
                  const value = e.target.value;
                  setLimitWarning(value.length > 10);
                  setDraft(value.slice(0, 10));
                  setError(null);
                }}
                onBlur={finish}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") {
                    setDraft(pod.name);
                    setError(null);
                    setLimitWarning(false);
                    setEditing(false);
                  }
                }}
                className={`text-sm font-semibold bg-[#1e1e2e] border text-white rounded px-1.5 py-0.5 w-full outline-none ${error || limitWarning ? "border-red-500" : "border-amber-300/70"}`}
              />
              {limitWarning && (
                <p className="text-[0.6rem] text-red-300 mt-0.5 leading-tight">
                  Only 10 characters allowed
                </p>
              )}
              {error && (
                <p className="text-[0.65rem] text-red-300 mt-0.5 leading-tight">
                  {error}
                </p>
              )}
            </div>
          ) : (
            <span
              title="Click to rename"
              onClick={() => {
                setDraft(pod.name);
                setLimitWarning(false);
                setEditing(true);
              }}
              className="text-base font-semibold text-slate-100 cursor-pointer truncate block hover:text-amber-200 transition-colors"
            >
              {pod.name}
            </span>
          )}
        </div>

        {isWinner && (
          <span className="text-amber-400 text-xs shrink-0 opacity-0"> </span>
        )}
      </div>

      {/* last seen — hidden until we have real battery hardware */}
      {/* <div className="mt-1 pl-[1.125rem]">
        <div className="text-[0.6rem] text-[#444]">
          {pod.lastSeen ? <TimeAgo ts={pod.lastSeen} /> : "never seen"}
        </div>
      </div> */}
    </div>
  );
}

// ── sidebar container ─────────────────────────────────────────────────────────

interface Props {
  pods: Record<string, PodState>;
  winnerId: string | number | null | undefined;
  serialConnected: boolean;
  hubBattery: BatteryInfo | null;
  onRename: (id: string | number, name: string) => Promise<string | null>;
  onReset: () => void;
}

export default function PodList({
  pods,
  winnerId,
  serialConnected,
  hubBattery,
  onRename,
  onReset,
}: Props) {
  // Keep a stable time source without calling Date.now() in render
  const [now, setNow] = useState(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10_000);
    return () => clearInterval(id);
  }, []);

  const all = Object.values(pods).sort((a, b) => Number(a.id) - Number(b.id));
  const active = all.filter((p) => p.lastSeen && now - p.lastSeen < STALE_MS);

  return (
    <div className="flex flex-col h-full">
      {/* panel header */}
      <div className="px-4 py-4 border-b border-[#2b2f45] shrink-0">
        <div className="text-sm text-slate-200">
          {hubBattery && hubBattery.pct >= 0 ? (
            <div className="flex items-center gap-2">
              <BatteryBar
                pct={hubBattery.pct}
                charging={hubBattery.charging}
                small
              />
              <span>{hubBattery.pct}%</span>
            </div>
          ) : null}
        </div>

        <p className="text-sm font-semibold text-slate-100">
          Pods ({active.length} Connected)
        </p>
      </div>

      {/* pod rows */}
      <div className="flex-1 overflow-y-auto">
        {active.length === 0 ? (
          <div className="px-4 py-8 text-center">
            {serialConnected ? (
              <>
                <div className="flex items-center justify-center gap-1.5 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#555] animate-pulse" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#444] animate-pulse [animation-delay:0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#333] animate-pulse [animation-delay:0.4s]" />
                </div>
                <p className="text-slate-200 text-sm">Scanning for pods…</p>
                <p className="text-slate-300 text-xs mt-1">
                  Power on a pod to see it here
                </p>
              </>
            ) : (
              <>
                <p className="text-slate-200 text-sm">Connect the hub</p>
                <p className="text-slate-300 text-xs mt-1">
                  Plug in the USB cable
                </p>
              </>
            )}
          </div>
        ) : (
          active.map((pod) => (
            <PodRow
              key={pod.id}
              pod={pod}
              isWinner={String(pod.id) === String(winnerId)}
              now={now}
              onRename={onRename}
            />
          ))
        )}
      </div>

      {/* footer controls */}
      <div className="px-4 py-4 border-t border-[#2b2f45] shrink-0">
        <div className="mb-3 flex items-center gap-2 text-sm text-slate-100">
          <span
            className={`w-2 h-2 rounded-full ${
              serialConnected
                ? "bg-green-500 shadow-[0_0_6px_#22c55e]"
                : "bg-red-500"
            }`}
          />
          <span>{serialConnected ? "Hub Connected" : "Hub Not Connected"}</span>
        </div>

        <div className="mb-3 flex items-center justify-between gap-3 text-sm font-medium text-slate-100">
          <span>Enable sound</span>
          <Switch
            checked={soundEnabled}
            aria-label="Enable sound"
            onChange={async (checked) => {
              const enabled = await setBuzzSoundEnabled(checked);
              setSoundEnabled(enabled);
            }}
            style={{ backgroundColor: soundEnabled ? "#22c55e" : "#ef4444" }}
          />
        </div>

        <SystemVolume />

        <div className="flex items-center gap-2 border-t border-[#2b2f45] pt-3">
          <button
            onClick={onReset}
            className="flex-1 py-2 font-bold tracking-widest uppercase text-sm bg-transparent text-red-500 border border-red-500 rounded-lg hover:text-red-400 hover:border-red-400 active:scale-95 transition-all duration-200"
          >
            Reset
          </button>
          <div className="w-9 h-9 border border-[#3a3f5a] rounded-lg flex items-center justify-center hover:border-[#6b7399]">
            <SoundSettings />
          </div>
        </div>
      </div>
    </div>
  );
}
