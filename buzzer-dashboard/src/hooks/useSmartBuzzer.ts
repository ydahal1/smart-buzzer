"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  playBuzzSound,
  playResetSound,
  playSoundButton,
  preloadBuzzSounds,
} from "@/lib/buzz-sound";

export interface PodState {
  id: number | string;
  name: string;
  battery?: number;
  charging?: boolean;
  lastSeen?: number; // timestamp ms
}

export interface BatteryInfo {
  pct: number;
  charging: boolean;
}

export type SerialStatus = "connecting" | "connected" | "error";

export interface SmartBuzzerHook {
  winner: PodState | null;
  pods: Record<string, PodState>;
  hubBattery: BatteryInfo | null;
  serialStatus: SerialStatus;
  serialLabel: string;
  reset: () => void;
  renamePod: (id: string | number, name: string) => Promise<string | null>;
  addPod: (id: number, name: string) => void;
}

export function useSmartBuzzer(): SmartBuzzerHook {
  const [winner, setWinner] = useState<PodState | null>(null);
  const [pods, setPods] = useState<Record<string, PodState>>({});
  const [hubBattery, setHubBattery] = useState<BatteryInfo | null>(null);
  const [serialStatus, setSerialStatus] = useState<SerialStatus>("connecting");
  const [serialLabel, setSerialLabel] = useState("Hub not connected");
  const wsRef = useRef<WebSocket | null>(null);

  const setSoundLed = useCallback((button: number, on: boolean) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ event: "sound_led", button, on }));
    }
  }, []);

  useEffect(() => {
    void preloadBuzzSounds();
  }, []);

  const updatePod = useCallback(
    (id: string | number, updates: Partial<PodState>) => {
      setPods((prev) => ({
        ...prev,
        [String(id)]: {
          ...{ id, name: `Pod ${id}` },
          ...prev[String(id)],
          ...updates,
        },
      }));
    },
    [],
  );

  const handleMessage = useCallback(
    (data: Record<string, unknown>) => {
      switch (data.event) {
        case "serial_connected":
          setSerialStatus("connected");
          setSerialLabel("Hub connected");
          break;
        case "serial_error":
          setSerialStatus("error");
          setSerialLabel("Hub not connected");
          break;
        case "reset":
          setWinner(null);
          playResetSound();
          break;
        case "sound_button": {
          const button = Number(data.button);
          if (Number.isInteger(button) && button >= 1 && button <= 4) {
            playSoundButton(button, {
              onStart: () => setSoundLed(button, true),
              onEnd: () => setSoundLed(button, false),
            });
          }
          break;
        }
        case "heartbeat":
          updatePod(data.id as string | number, {
            ...(data.name ? { name: data.name as string } : {}),
            battery: data.battery as number,
            charging: !!data.charging,
            lastSeen: Date.now(),
          });
          break;
        case "battery":
          if (data.id === "hub" || data.id === "master") {
            setHubBattery({
              pct: data.battery as number,
              charging: !!data.charging,
            });
          } else {
            updatePod(data.id as string | number, {
              battery: data.battery as number,
              charging: !!data.charging,
            });
          }
          break;
        case "state": {
          // Restore serial status and winner — do NOT pre-populate pods from
          // playerNames; pods only appear when they actually communicate.
          const battery = data.battery as
            | Record<string, BatteryInfo>
            | undefined;
          const winnerData = data.winner as PodState | null | undefined;
          if (data.serialConnected === true) {
            setSerialStatus("connected");
            setSerialLabel("Hub connected");
          } else {
            setSerialStatus("error");
            setSerialLabel("Hub not connected");
          }
          // Accept the legacy "master" key when restoring older state.
          const savedHubBattery = battery?.hub ?? battery?.master;
          if (savedHubBattery) setHubBattery(savedHubBattery);
          // Restore winner (it was set before this page load)
          if (winnerData) {
            updatePod(winnerData.id, { ...winnerData, lastSeen: Date.now() });
            setWinner(winnerData);
          }
          break;
        }
        case "rename":
          updatePod(data.id as string | number, { name: data.name as string });
          break;
        case "pod_removed":
          setPods((prev) => {
            const next = { ...prev };
            delete next[String(data.id)];
            return next;
          });
          break;
        default:
          // Buzz event
          if (data.id !== undefined) {
            const pod: PodState = {
              id: data.id as number | string,
              name: (data.name as string) ?? `Pod ${data.id}`,
              battery: data.battery as number | undefined,
              charging: data.charging as boolean | undefined,
              lastSeen: Date.now(),
            };
            updatePod(pod.id, pod);
            setWinner(pod);
            playBuzzSound();
          }
      }
    },
    [setSoundLed, updatePod],
  );

  useEffect(() => {
    function connect() {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;
      ws.onopen = () => {};
      ws.onclose = () => {
        setSerialStatus("error");
        setSerialLabel("Hub not connected");
        setTimeout(connect, 2000);
      };
      ws.onerror = () => {};
      ws.onmessage = (e) => {
        try {
          handleMessage(
            JSON.parse(e.data as string) as Record<string, unknown>,
          );
        } catch {}
      };
    }
    connect();
    fetch("/api/state")
      .then((r) => r.json())
      .then((s: unknown) => handleMessage({ event: "state", ...(s as object) }))
      .catch(() => {});
    return () => {
      wsRef.current?.close();
    };
  }, [handleMessage]);

  const reset = useCallback(() => {
    fetch("/api/reset", { method: "POST" }).catch(() => {});
    setWinner(null);
  }, []);

  const renamePod = useCallback(
    async (id: string | number, name: string): Promise<string | null> => {
      const res = await fetch(`/api/rename/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      }).catch(() => null);
      if (!res) return "Network error";
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        return body.error ?? "Rename failed";
      }
      const body = (await res.json()) as { name: string };
      updatePod(id, { name: body.name });
      return null;
    },
    [updatePod],
  );

  const addPod = useCallback(
    (id: number, name: string) => {
      updatePod(id, { id, name });
      fetch(`/api/rename/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      }).catch(() => {});
    },
    [updatePod],
  );

  return {
    winner,
    pods,
    hubBattery,
    serialStatus,
    serialLabel,
    reset,
    renamePod,
    addPod,
  };
}
