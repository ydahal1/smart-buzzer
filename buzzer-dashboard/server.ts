import { createServer } from "http";
import { parse } from "url";
import { loadEnvConfig } from "@next/env";
import next from "next";
import { WebSocketServer } from "ws";
import { SerialPort } from "serialport";
import { ReadlineParser } from "@serialport/parser-readline";
import {
  getState,
  broadcast,
  setWss,
  setSerialPort,
  clearSerialPort,
  getSerialPort,
  loadNames,
  saveNames,
} from "@/lib/hub";
import { isFatalStartupError, shouldRetrySerialError } from "@/lib/startup";

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

const hostname = "localhost";
const port = parseInt(process.env.PORT || "8000");
const SERIAL = process.env.SERIAL_PORT || "/dev/cu.usbserial-0001";
const BAUD = parseInt(process.env.BAUD_RATE || "115200");

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// Load persisted pod names — do NOT wipe them on restart
getState().playerNames = loadNames();

// Track which pods have had their stored name pushed to them this session
const namesSynced = new Set<string>();

app.prepare().then(() => {
  const httpServer = createServer(async (req, res) => {
    const parsedUrl = parse(req.url!, true);
    await handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });
  setWss(wss);

  // Get Next.js's own upgrade handler so HMR WebSockets keep working
  const nextUpgrade = (
    app as unknown as {
      getUpgradeHandler?: () => (
        req: unknown,
        socket: unknown,
        head: unknown,
      ) => void;
    }
  ).getUpgradeHandler?.();

  httpServer.on("upgrade", (request, socket, head) => {
    const { pathname } = parse(request.url!);
    if (pathname === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) =>
        wss.emit("connection", ws, request),
      );
    } else if (nextUpgrade) {
      nextUpgrade(request, socket, head);
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", (ws) => {
    ws.send(JSON.stringify({ event: "state", ...getState() }));
    ws.on("error", () => {});
    ws.on("message", (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (data.event !== "sound_led") return;
      const button = Number(data.button);
      const on = data.on;
      if (!Number.isInteger(button) || button < 1 || button > 4 ||
          typeof on !== "boolean") return;

      const serial = getSerialPort();
      if (serial?.isOpen) {
        serial.write(`SOUND_LED:${button}:${on ? "ON" : "OFF"}\n`);
      }
    });
    // Trigger pod discovery so the new client sees pods right away
    const port = getSerialPort();
    if (port?.isOpen) port.write("SCAN\n");
  });

  connectSerial();

  httpServer.listen(port, () =>
    console.log(`🚀 Smart Buzzer → http://${hostname}:${port}`),
  );
}).catch((err: NodeJS.ErrnoException) => {
  console.error("Failed to initialize app:", err.message);
  process.exit(1);
});

function connectSerial() {
  console.log(`📡 Connecting to ${SERIAL} at ${BAUD} baud…`);

  const serial = new SerialPort({ path: SERIAL, baudRate: BAUD });
  const parser = serial.pipe(new ReadlineParser({ delimiter: "\n" }));
  setSerialPort(serial);

  serial.on("open", () => {
    console.log("✅ Serial connected");
    getState().serialConnected = true;
    broadcast({ event: "serial_connected", port: SERIAL });
    // Ask all pods to report immediately
    serial.write("SCAN\n");
  });

  serial.on("error", (err: NodeJS.ErrnoException) => {
    console.error(`❌ Serial error: ${err.message}`);
    getState().serialConnected = false;
    const friendly = err.message.includes("No such file")
      ? `Hub not found on ${SERIAL} — plug in the USB cable`
      : err.message.includes("Access denied")
        ? `Port ${SERIAL} is in use by another app`
        : err.message;
    broadcast({ event: "serial_error", message: friendly });
    setTimeout(connectSerial, 3000);
  });

  serial.on("close", () => {
    console.log("Serial disconnected, retrying…");
    getState().serialConnected = false;
    broadcast({
      event: "serial_error",
      message: "Hub disconnected — retrying…",
    });
    clearSerialPort();
    setTimeout(connectSerial, 3000);
  });

  parser.on("data", (raw: string) => {
    const line = raw.trim();
    if (!line) return;
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(line);
    } catch {
      return;
    }

    const s = getState();

    // Battery / heartbeat events
    if (data.event === "heartbeat" || data.event === "battery") {
      const id = String(data.id);
      if (data.battery !== undefined) {
        s.battery[id] = {
          pct: data.battery as number,
          charging: !!data.charging,
        };
      }
      s.lastSeen[id] = Date.now();

      // Register new pod with default name
      if (!s.playerNames[id]) {
        s.playerNames[id] = id;
        saveNames(s.playerNames);
      }

      // Push stored name to pod once per server session
      if (!namesSynced.has(id)) {
        namesSynced.add(id);
        const serial = getSerialPort();
        if (serial?.isOpen) serial.write(`NAME:${id}:${s.playerNames[id]}\n`);
      }

      broadcast({ ...data, name: s.playerNames[id] });
      return;
    }

    // Physical sound buttons do not affect the current winner.
    if (data.event === "sound_button") {
      const button = Number(data.button);
      if (Number.isInteger(button) && button >= 1 && button <= 4) {
        broadcast({ event: "sound_button", button });
      }
      return;
    }

    // Always use user-set name if available, otherwise default to "Pod N".
    // Ignore the pod's self-reported name (may be stale NVS data from old firmware).
    data.name = s.playerNames[String(data.id)] ?? `Pod ${data.id}`;

    // Track battery from buzz event
    if (data.id !== undefined && data.battery !== undefined) {
      s.battery[String(data.id)] = {
        pct: data.battery as number,
        charging: !!data.charging,
      };
    }

    // Update winner state
    if (data.id !== undefined && !s.locked) {
      s.winner = data as {
        id: number | string;
        name: string;
        battery?: number;
        charging?: boolean;
      };
      s.locked = true;
    } else if (data.event === "reset") {
      s.winner = null;
      s.locked = false;
    }

    broadcast(data);
  });
}
