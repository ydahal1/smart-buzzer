import { WebSocketServer } from "ws";
import type { SerialPort } from "serialport";
import fs from "fs";
import path from "path";

const NAMES_FILE = path.resolve("./pods.json");
export const STALE_MS = 90_000;

export function loadNames(file = NAMES_FILE): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveNames(
  names: Record<string, string>,
  file = NAMES_FILE,
): void {
  try {
    fs.writeFileSync(file, JSON.stringify(names, null, 2), "utf8");
  } catch (e) {
    console.error("Failed to save pod names:", e);
  }
}

export interface BatteryInfo {
  pct: number;
  charging: boolean;
}

export interface PodData {
  id: number | string;
  name: string;
  battery?: number;
  charging?: boolean;
}

export interface AppState {
  winner: PodData | null;
  locked: boolean;
  battery: Record<string, BatteryInfo>;
  playerNames: Record<string, string>;
  lastSeen: Record<string, number>;
  serialConnected: boolean;
}

// Use globalThis so server.ts and Next.js API routes share the same state
// even though Next.js loads this module in its own module registry.
declare global {
  // eslint-disable-next-line no-var
  var __smartBuzzerState: AppState | undefined;
  // eslint-disable-next-line no-var
  var __smartBuzzerWss: WebSocketServer | null | undefined;
  // eslint-disable-next-line no-var
  var __smartBuzzerPort: SerialPort | null | undefined;
}

globalThis.__smartBuzzerState ??= {
  winner: null,
  locked: false,
  battery: {},
  playerNames: {},
  lastSeen: {},
  serialConnected: false,
};

const state = globalThis.__smartBuzzerState;
let _wss = globalThis.__smartBuzzerWss ?? null;
let _port = globalThis.__smartBuzzerPort ?? null;

export const getState = () => state;
export const getSerialPort = () => _port;
export const setWss = (w: WebSocketServer) => {
  _wss = w;
  globalThis.__smartBuzzerWss = w;
};
export const setSerialPort = (p: SerialPort) => {
  _port = p;
  globalThis.__smartBuzzerPort = p;
};
export const clearSerialPort = () => {
  _port = null;
  globalThis.__smartBuzzerPort = null;
};

export function broadcast(data: object) {
  const msg = JSON.stringify(data);
  _wss?.clients.forEach((client) => {
    if (client.readyState === 1) client.send(msg);
  });
}
