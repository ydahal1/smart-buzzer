export type SoundType = string;

export interface BuzzSoundDefinition {
  id: string;
  label: string;
  file: string;
}

const STORAGE_KEY = "buzzSoundType";
const RESET_STORAGE_KEY = "resetSoundType";
const DEFAULT_SOUND = "wrong-answer-buzzer";
const DEFAULT_RESET_SOUND = "four-note-phone-ringtone";
const SOUND_BUTTON_STORAGE_PREFIX = "soundButtonType";
const DEFAULT_SOUND_BUTTONS: readonly SoundType[] = [
  "wrong-answer-buzzer",
  "sharp-wrong-answer-buzzer",
  "long-error-beep",
  "metallic-nail-drop-ding",
];
const LEGACY_SOUNDS = new Set(["buzzer", "game-show", "ding", "beep"]);

let audioContext: AudioContext | null = null;
let buzzSoundEnabled = false;
let catalogPromise: Promise<BuzzSoundDefinition[]> | null = null;
let resetCatalogPromise: Promise<BuzzSoundDefinition[]> | null = null;
let lastResetSoundAt = 0;
let selectedResetSound: SoundType | null = null;
const activeResetSources = new Set<AudioBufferSourceNode>();
const soundFiles = new Map<string, string>();
const soundBuffers = new Map<string, AudioBuffer>();
const loadingBuffers = new Map<string, Promise<AudioBuffer | null>>();
const activeSoundButtonCounts = new Map<number, number>();

export interface SoundPlaybackEvents {
  onStart?: () => void;
  onEnd?: () => void;
}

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

export function getResetSoundType(): SoundType {
  if (selectedResetSound !== null) return selectedResetSound;
  if (typeof window === "undefined") return DEFAULT_RESET_SOUND;
  selectedResetSound =
    localStorage.getItem(RESET_STORAGE_KEY) || DEFAULT_RESET_SOUND;
  return selectedResetSound;
}

export function setResetSoundType(type: SoundType) {
  selectedResetSound = type;
  localStorage.setItem(RESET_STORAGE_KEY, type);
  if (type === "none") {
    activeResetSources.forEach((source) => source.stop());
    activeResetSources.clear();
    return;
  }
  void loadResetSoundCatalog().then(() => loadBuzzSound(type));
}

export function getSoundButtonType(button: number): SoundType {
  const fallback = DEFAULT_SOUND_BUTTONS[button - 1] ?? DEFAULT_SOUND;
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(`${SOUND_BUTTON_STORAGE_PREFIX}${button}`) || fallback;
}

export function setSoundButtonType(button: number, type: SoundType) {
  if (button < 1 || button > DEFAULT_SOUND_BUTTONS.length) return;
  localStorage.setItem(`${SOUND_BUTTON_STORAGE_PREFIX}${button}`, type);
  if (type !== "none") void loadBuzzSound(type);
}

export function playSoundButton(
  button: number,
  events: SoundPlaybackEvents = {},
) {
  playBuzzSound(getSoundButtonType(button), {
    onStart: () => {
      const count = activeSoundButtonCounts.get(button) ?? 0;
      activeSoundButtonCounts.set(button, count + 1);
      if (count === 0) events.onStart?.();
    },
    onEnd: () => {
      const count = Math.max(0, (activeSoundButtonCounts.get(button) ?? 1) - 1);
      if (count === 0) {
        activeSoundButtonCounts.delete(button);
        events.onEnd?.();
      } else {
        activeSoundButtonCounts.set(button, count);
      }
    },
  });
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

export function loadResetSoundCatalog(): Promise<BuzzSoundDefinition[]> {
  if (typeof window === "undefined") return Promise.resolve([]);
  resetCatalogPromise ??= fetch("/resetsounds/sounds.json", { cache: "no-store" })
    .then((response) => {
      if (!response.ok) throw new Error("Unable to load reset sound catalog");
      return response.json() as Promise<BuzzSoundDefinition[]>;
    })
    .then((sounds) => {
      sounds.forEach((sound) => soundFiles.set(sound.id, sound.file));
      return sounds;
    });
  return resetCatalogPromise;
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
  const [buzzSounds, resetSounds] = await Promise.all([
    loadBuzzSoundCatalog().catch(() => []),
    loadResetSoundCatalog().catch(() => []),
  ]);
  const sounds = [...buzzSounds, ...resetSounds];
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

export function playBuzzSound(
  type?: SoundType,
  events: SoundPlaybackEvents = {},
) {
  if (!buzzSoundEnabled) return;
  const selected = type ?? getSoundType();
  if (selected === "none") return;

  void loadBuzzSound(selected).then((buffer) => {
    const ctx = getAudioContext();
    if (!buffer || !ctx || !buzzSoundEnabled) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.addEventListener("ended", () => events.onEnd?.(), { once: true });
    source.start();
    events.onStart?.();
  });
}

export function playResetSound(type?: SoundType) {
  if (!buzzSoundEnabled) return;

  const selected = type ?? getResetSoundType();
  if (selected === "none") return;

  // A reset requested by the dashboard is broadcast immediately and then
  // echoed by the HUB over serial. Treat those as one reset sound.
  const now = Date.now();
  if (now - lastResetSoundAt < 750) return;
  lastResetSoundAt = now;

  void loadResetSoundCatalog()
    .then(() => loadBuzzSound(selected))
    .then((buffer) => {
      const ctx = getAudioContext();
      if (!buffer || !ctx || !buzzSoundEnabled) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      activeResetSources.add(source);
      source.addEventListener("ended", () => activeResetSources.delete(source));
      source.start();
    });
}
