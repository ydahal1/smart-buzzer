"use client";
import type { BatteryInfo, SerialStatus } from "@/hooks/useSmartBuzzer";
import BatteryBar from "./BatteryBar";
import SoundSettings from "./SoundSettings";

interface Props {
  serialStatus: SerialStatus;
  serialLabel: string;
  masterBattery: BatteryInfo | null;
}

export default function Header({
  serialStatus,
  serialLabel,
  masterBattery,
}: Props) {
  const dotClass =
    serialStatus === "connected"
      ? "bg-green-500 shadow-[0_0_8px_#22c55e]"
      : serialStatus === "error"
        ? "bg-red-500"
        : "bg-[#444]";

  return (
    <header className="flex items-center justify-between px-6 py-3 bg-[#111118] border-b border-[#222]">
      <h1 className="text-[1.05rem] font-semibold tracking-[0.2em] text-[#aaa]">
        ⚡ Smart Buzzer
      </h1>
      <div className="flex items-center gap-4">
        {masterBattery && (
          <div className="flex items-center gap-2 text-xs text-[#555] pr-4 border-r border-[#333]">
            <span className="text-[#444]">Hub</span>
            <BatteryBar
              pct={masterBattery.pct}
              charging={masterBattery.charging}
              small
            />
          </div>
        )}
        <div className="flex items-center gap-2 text-xs text-[#555]">
          <div className={`w-2 h-2 rounded-full transition-all ${dotClass}`} />
          <span>{serialLabel}</span>
        </div>
        <SoundSettings />
      </div>
    </header>
  );
}
