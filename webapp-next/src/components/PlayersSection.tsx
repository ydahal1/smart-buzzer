'use client';
import type { PodState } from '@/hooks/useSmartBuzzer';
import PodCard from './PodCard';

interface Props {
  pods:     Record<string, PodState>;
  winnerId: string | number | null | undefined;
  onRename: (id: string | number, name: string) => void;
  onAddPod: (id: number, name: string) => void;
}

export default function PlayersSection({ pods, winnerId, onRename, onAddPod }: Props) {
  const handleAdd = () => {
    const idStr = window.prompt('Enter pod number (e.g. 1, 2, 3):');
    if (!idStr || isNaN(Number(idStr))) return;
    const name = window.prompt(`Name for Pod ${idStr}:`, `Player ${idStr}`);
    if (!name?.trim()) return;
    onAddPod(parseInt(idStr, 10), name.trim());
  };

  const sorted = Object.values(pods).sort((a, b) => Number(a.id) - Number(b.id));

  return (
    <section className="px-6 py-5 bg-[#111118] border-t border-[#1e1e2e]">
      <div className="flex items-center justify-center gap-4 mb-4">
        <h2 className="text-[0.7rem] tracking-[0.2em] uppercase text-[#333]">Pods</h2>
        <button
          onClick={handleAdd}
          className="text-xs px-3 py-1 bg-transparent border border-[#2a2a3e] text-[#444] rounded-md hover:border-[#555] hover:text-[#888] transition-all"
        >
          + Add Pod
        </button>
      </div>
      {sorted.length === 0 ? (
        <p className="text-center text-[#2a2a3e] text-sm italic">No pods seen yet</p>
      ) : (
        <div className="flex flex-wrap gap-3 justify-center">
          {sorted.map(pod => (
            <PodCard
              key={pod.id}
              pod={pod}
              isWinner={String(pod.id) === String(winnerId)}
              onRename={onRename}
            />
          ))}
        </div>
      )}
    </section>
  );
}
