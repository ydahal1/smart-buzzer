interface Props {
  pct: number;
  charging?: boolean;
  small?: boolean;
}

export default function BatteryBar({ pct, charging, small }: Props) {
  if (charging && pct < 0) {
    return <span className="text-green-400 text-xs">⚡ Plugged in</span>;
  }
  if (pct < 0) {
    return <span className="text-[0.65rem] text-[#444] italic">N/A</span>;
  }

  const fill = pct <= 20 ? '#ef4444' : pct <= 50 ? '#f59e0b' : '#22c55e';
  const w    = small ? 18 : 22;
  const h    = small ? 9  : 11;

  return (
    <div className="flex items-center gap-1.5">
      <div
        className="relative border border-[#555] rounded-[2px]"
        style={{ width: w, height: h }}
      >
        <div
          className="absolute left-px top-px bottom-px rounded-[1px] transition-[width] duration-500"
          style={{ width: `${Math.max(pct, 3)}%`, background: fill }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 bg-[#555] rounded-r-[1px]"
          style={{ right: -3, width: 2, height: small ? 3 : 4 }}
        />
      </div>
      <span className="text-[0.65rem] text-[#666]">{pct}%</span>
      {charging && <span className="text-green-400 text-[0.7rem]">⚡</span>}
    </div>
  );
}
