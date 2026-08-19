"use client";

import WinnerDisplay from "@/components/WinnerDisplay";
import { useSmartBuzzer } from "@/hooks/useSmartBuzzer";

export default function JumbotronPage() {
  const { winner } = useSmartBuzzer();

  return (
    <div className="h-screen bg-[#0a0a0f] text-white flex overflow-hidden">
      <main className="relative min-w-0 flex-1 flex flex-col items-center justify-center px-8 py-10 text-center overflow-auto border-[16px] border-amber-400 rounded-2xl m-4">
        <WinnerDisplay winner={winner} />
      </main>
    </div>
  );
}
