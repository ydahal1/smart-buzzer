"use client";
import { useState } from "react";
import { Drawer } from "antd";
import { useSmartBuzzer } from "@/hooks/useSmartBuzzer";
import WinnerDisplay from "@/components/WinnerDisplay";
import PodList from "@/components/PodList";

export default function Dashboard() {
  const { winner, pods, serialStatus, reset, renamePod } =
    useSmartBuzzer();
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);

  return (
    <div className="h-screen bg-[#0a0a0f] text-white flex flex-col overflow-hidden">
      <Drawer
        placement="left"
        open={leftDrawerOpen}
        onClose={() => setLeftDrawerOpen(false)}
        size="large"
        closable
        title="Connected Pods"
        styles={{
          header: { background: "#111118", borderColor: "#1a1a28" },
          body: { padding: 0, background: "#111118" },
        }}
      >
        <PodList
          pods={pods}
          winnerId={winner?.id}
          serialConnected={serialStatus === "connected"}
          onRename={renamePod}
          onReset={reset}
        />
      </Drawer>

      <main
        className="relative flex-1 flex flex-col items-center justify-center px-8 py-10 text-center overflow-auto border-[16px] border-amber-400 rounded-2xl m-4 cursor-pointer"
        onDoubleClick={() => setLeftDrawerOpen(true)}
        onTouchEnd={(event) => {
          if (event.changedTouches.length !== 1) return;
          const touch = event.changedTouches[0];
          if (touch.clientX === 0 && touch.clientY === 0) return;
          setLeftDrawerOpen(true);
        }}
        aria-label="Double-tap to open pods"
      >
        <WinnerDisplay winner={winner} />
      </main>
    </div>
  );
}
