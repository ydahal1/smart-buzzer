export type SoundType = "buzzer" | "ding" | "beep" | "none";
const STORAGE_KEY = "buzzSoundType";

export function getSoundType(): SoundType {
  if (typeof window === "undefined") return "buzzer";
  return (localStorage.getItem(STORAGE_KEY) as SoundType) ?? "buzzer";
}

export function setSoundType(type: SoundType) {
  localStorage.setItem(STORAGE_KEY, type);
}

export function playBuzzSound(type?: SoundType) {
  const t = type ?? getSoundType();
  if (t === "none") return;
  const ctx = new AudioContext();
  if (t === "buzzer") playBuzzer(ctx);
  else if (t === "ding") playDing(ctx);
  else if (t === "beep") playBeep(ctx);
}

function playBuzzer(ctx: AudioContext) {
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.6, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
  [
    [480, 0],
    [380, 0.08],
    [300, 0.18],
    [240, 0.3],
  ].forEach(([freq, t]) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, ctx.currentTime + t);
    osc.connect(gain);
    osc.start(ctx.currentTime + t);
    osc.stop(ctx.currentTime + 0.6);
  });
}

function playDing(ctx: AudioContext) {
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.5, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.1);
  osc.connect(gain);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 1.2);
}

function playBeep(ctx: AudioContext) {
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.4, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.setValueAtTime(1000, ctx.currentTime);
  osc.connect(gain);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + 0.15);
}
