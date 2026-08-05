"use client";
import { useSmartBuzzer } from "@/hooks/useSmartBuzzer";
import WinnerDisplay from "@/components/WinnerDisplay";
import PodList from "@/components/PodList";

export default function Dashboard() {
  const { winner, pods, masterBattery, serialStatus, reset, renamePod } =
    useSmartBuzzer();

  return (
    <div className="h-screen bg-[#0a0a0f] text-white flex flex-col overflow-hidden">
      <div className="flex flex-1 overflow-hidden">
        {/* ── left sidebar: pod telemetry ─────────────────────────── */}
        <aside className="w-64 bg-[#111118] border-r border-[#1a1a28] flex flex-col overflow-hidden shrink-0">
          <PodList
            pods={pods}
            winnerId={winner?.id}
            serialConnected={serialStatus === "connected"}
            masterBattery={masterBattery}
            onRename={renamePod}
            onReset={reset}
          />
        </aside>

        {/* ── main panel: buzzer activity ─────────────────────── */}
        <main className="relative flex-1 flex flex-col items-center justify-center px-8 py-10 text-center overflow-auto border-[16px] border-amber-400 rounded-2xl m-4">
          <WinnerDisplay winner={winner} />
        </main>
      </div>
    </div>
  );
}
