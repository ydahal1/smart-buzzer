"use client";
import type { PodState } from "@/hooks/useSmartBuzzer";

const waitingText = "WAITING FOR BUZZ";

export default function WinnerDisplay({ winner }: { winner: PodState | null }) {
  if (!winner) {
    return (
      <div className="flex items-center justify-center select-none">
        <div className="relative text-[clamp(1rem,2vw,2.1rem)] font-black tracking-[0.55em] text-amber-200/95 uppercase">
          {waitingText.split("").map((char, index) => (
            <span
              key={`${char}-${index}`}
              style={{
                animation: `letterGlow 1.6s ease-in-out ${index * 0.08}s infinite`,
                display: "inline-block",
              }}
            >
              {char === " " ? "\u00A0" : char}
            </span>
          ))}
        </div>
      </div>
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
