"use client";
import type { PodState } from "@/hooks/useSmartBuzzer";

export default function WinnerDisplay({ winner }: { winner: PodState | null }) {
  if (!winner) {
    return (
      <p className="text-[#333] text-xl tracking-[0.2em] uppercase select-none">
        Waiting for buzz
      </p>
    );
  }

  return (
    <div
      key={String(winner.id)}
      style={{ animation: "popIn 0.35s cubic-bezier(0.34,1.56,0.64,1)" }}
    >
      <div
        className="font-extrabold leading-none mb-4 select-none"
        style={{
          fontSize: "clamp(4rem, 14.4vw, 11.2rem)",
          background: "linear-gradient(135deg, #f59e0b, #ef4444)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
        }}
      >
        {winner.name}
      </div>
    </div>
  );
}
