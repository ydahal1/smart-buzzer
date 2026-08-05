export type SoundType = string;

export interface BuzzSoundDefinition {
  id: string;
  label: string;
  file: string;
}

const STORAGE_KEY = "buzzSoundType";
const DEFAULT_SOUND = "wrong-answer-buzzer";
const LEGACY_SOUNDS = new Set(["buzzer", "game-show", "ding", "beep"]);

let audioContext: AudioContext | null = null;
let buzzSoundEnabled = false;
let catalogPromise: Promise<BuzzSoundDefinition[]> | null = null;
const soundFiles = new Map<string, string>();
const soundBuffers = new Map<string, AudioBuffer>();
const loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  audioContext ??= new AudioContext();
  return audioContext;
}

export function getSoundType(): SoundType {
  if (typeof window === "undefined") return DEFAULT_SOUND;
  const saved = localStorage.getItem(STORAGE_KEY);
  return !saved || LEGACY_SOUNDS.has(saved) ? DEFAULT_SOUND : saved;
}

export function setSoundType(type: SoundType) {
  localStorage.setItem(STORAGE_KEY, type);
  if (type !== "none") void loadBuzzSound(type);
}

export function loadBuzzSoundCatalog(): Promise<BuzzSoundDefinition[]> {
  if (typeof window === "undefined") return Promise.resolve([]);
  catalogPromise ??= fetch("/buzzersounds/sounds.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Unable to load sound catalog");
      return response.json() as Promise<BuzzSoundDefinition[]>;
    })
    .then((sounds) => {
      sounds.forEach((sound) => soundFiles.set(sound.id, sound.file));
      return sounds;
    });
  return catalogPromise;
}

async function loadBuzzSound(id: string): Promise<AudioBuffer | null> {
  const existing = soundBuffers.get(id);
  if (existing) return existing;

  const pending = loadingBuffers.get(id);
  if (pending) return pending;

  const promise = (async () => {
    const ctx = getAudioContext();
    if (!ctx) return null;
    if (!soundFiles.has(id)) await loadBuzzSoundCatalog();
    const file = soundFiles.get(id);
    if (!file) return null;
    const response = await fetch(file);
    if (!response.ok) return null;
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    soundBuffers.set(id, buffer);
    return buffer;
  })()
    .catch(() => null)
    .finally(() => loadingBuffers.delete(id));

  loadingBuffers.set(id, promise);
  return promise;
}

export async function preloadBuzzSounds(): Promise<void> {
  const sounds = await loadBuzzSoundCatalog().catch(() => []);
  await Promise.all(sounds.map((sound) => loadBuzzSound(sound.id)));
}

export async function setBuzzSoundEnabled(enabled: boolean): Promise<boolean> {
  buzzSoundEnabled = enabled;
  if (!enabled) return false;

  const ctx = getAudioContext();
  if (!ctx) {
    buzzSoundEnabled = false;
    return false;
  }

  try {
    await ctx.resume();
    buzzSoundEnabled = ctx.state === "running";
    if (buzzSoundEnabled) void preloadBuzzSounds();
  } catch {
    buzzSoundEnabled = false;
  }
  return buzzSoundEnabled;
}

export function playBuzzSound(type?: SoundType) {
  if (!buzzSoundEnabled) return;
  const selected = type ?? getSoundType();
  if (selected === "none") return;

  void loadBuzzSound(selected).then((buffer) => {
    const ctx = getAudioContext();
    if (!buffer || !ctx || !buzzSoundEnabled) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
  });
}
