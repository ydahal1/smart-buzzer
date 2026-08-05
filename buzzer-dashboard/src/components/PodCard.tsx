'use client';
import { useState } from 'react';
import type { PodState } from '@/hooks/useSmartBuzzer';
import BatteryBar from './BatteryBar';

interface Props {
  pod:      PodState;
  isWinner: boolean;
  onRename: (id: string | number, name: string) => void;
}

export default function PodCard({ pod, isWinner, onRename }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft,   setDraft]   = useState(pod.name);

  const finish = () => {
    const name = draft.trim() || pod.name;
    onRename(pod.id, name);
    setEditing(false);
  };

  return (
    <div
      className={`bg-[#1a1a28] rounded-[10px] p-3 min-w-[160px] flex items-start gap-2.5 border transition-all ${
        isWinner
          ? 'border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.2)]'
          : 'border-[#2a2a3e]'
      }`}
    >
      <div className="w-7 h-7 rounded-full bg-[#2a2a3e] flex items-center justify-center text-xs font-bold text-[#555] shrink-0 mt-0.5">
        {pod.id}
      </div>
      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            autoFocus
            maxLength={20}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onBlur={finish}
            onKeyDown={e => {
              if (e.key === 'Enter')  e.currentTarget.blur();
              if (e.key === 'Escape') { setDraft(pod.name); setEditing(false); }
            }}
            className="text-sm font-semibold bg-[#2a2a3e] border border-amber-400 text-white rounded px-1.5 py-0.5 w-full outline-none"
          />
        ) : (
          <div
            title="Click to rename"
            onClick={() => { setDraft(pod.name); setEditing(true); }}
            className="text-sm font-semibold cursor-pointer px-1 py-0.5 rounded hover:bg-[#2a2a3e] truncate"
          >
            {pod.name}
          </div>
        )}
        <div className="text-[0.6rem] text-[#444] mt-0.5 px-1">click to rename</div>
        {pod.battery !== undefined && (
          <div className="mt-1.5 px-1">
            <BatteryBar pct={pod.battery} charging={pod.charging} />
          </div>
        )}
      </div>
    </div>
  );
}
