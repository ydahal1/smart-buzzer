"use client";

import PodList from "@/components/PodList";
import WinnerDisplay from "@/components/WinnerDisplay";
import { useSmartBuzzer } from "@/hooks/useSmartBuzzer";

export default function HostPage() {
  const { winner, pods, serialStatus, reset, renamePod } = useSmartBuzzer();

  return (
    <div className="h-screen bg-[#0a0a0f] text-white flex overflow-hidden">
      <aside className="w-[clamp(18rem,27vw,26rem)] shrink-0 bg-[#111118] border-r border-[#2b2f45] flex flex-col">
        <div className="min-h-0 flex-1">
          <PodList
            pods={pods}
            winnerId={winner?.id}
            serialConnected={serialStatus === "connected"}
            onRename={renamePod}
            onReset={reset}
          />
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 flex flex-col items-center justify-center px-8 py-10 text-center overflow-auto border-[16px] border-amber-400 rounded-2xl m-4">
        <WinnerDisplay winner={winner} />
      </main>
    </div>
  );
}
