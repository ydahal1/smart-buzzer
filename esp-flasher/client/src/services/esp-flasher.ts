/// <reference types="w3c-web-serial" />
import { ESPLoader, Transport, type IEspLoaderTerminal } from "esptool-js";
import type { FirmwareManifest, FlashProgress } from "../types";

export type DeviceKind = "hub" | "pod";

export interface FlashResult {
  chipName: string;
  deviceMac: string;
  manifest: FirmwareManifest;
  port: SerialPort;
}

interface DeviceInfo {
  mac: string;
  role: DeviceKind;
  parent?: string;
}

const delay = (milliseconds: number) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

function toBinaryString(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let result = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    result += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return result;
}

async function loadManifest(kind: DeviceKind): Promise<FirmwareManifest> {
  const response = await fetch(`/firmware/${kind}/manifest.json`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${kind.toUpperCase()} firmware is not available yet.`);
  return response.json() as Promise<FirmwareManifest>;
}

export function supportsWebSerial(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export async function flashFirmware(
  kind: DeviceKind,
  onProgress: (progress: FlashProgress) => void,
  onLog: (message: string) => void,
  showAllPorts = false,
): Promise<FlashResult> {
  if (!supportsWebSerial()) {
    throw new Error("Web Serial is unavailable. Use desktop Chrome or Microsoft Edge.");
  }

  const manifest = await loadManifest(kind);
  onProgress({ percent: 2, label: "Choose the connected ESP32" });
  // Cover the common USB bridges used by ESP32 boards while hiding unrelated
  // Bluetooth and audio serial services from Chrome's protected chooser.
  const filters: SerialPortFilter[] = [
    { usbVendorId: 0x10c4 }, // Silicon Labs CP210x
    { usbVendorId: 0x1a86 }, // WCH CH340 / CH9102
    { usbVendorId: 0x0403 }, // FTDI
    { usbVendorId: 0x303a }, // Espressif native USB/JTAG
  ];
  const port = await navigator.serial.requestPort(showAllPorts ? undefined : { filters });
  // Keep the SLIP reader enabled (the default). ESP32 ROM bootloader packets
  // use SLIP framing; disabling it prevents the initial handshake.
  const transport = new Transport(port, false);
  const terminal: IEspLoaderTerminal = {
    clean: () => undefined,
    write: (message) => onLog(message),
    writeLine: (message) => onLog(message),
  };
  const loader = new ESPLoader({
    transport,
    baudrate: 460800,
    romBaudrate: 115200,
    terminal,
  });

  try {
    onProgress({ percent: 6, label: "Connecting to ESP32" });
    const chipName = await loader.main("default_reset");
    onLog(`Connected to ${chipName}`);
    const deviceMac = (await loader.chip.readMac(loader)).toUpperCase();
    onLog(`Device MAC: ${deviceMac}`);

    const fileArray = await Promise.all(
      manifest.parts.map(async (part) => {
        const response = await fetch(part.path, { cache: "no-store" });
        if (!response.ok) throw new Error(`Missing firmware file: ${part.path}`);
        return { data: toBinaryString(await response.arrayBuffer()), address: part.offset };
      }),
    );
    const totalBytes = fileArray.reduce((sum, file) => sum + file.data.length, 0);
    const bytesBeforeFile = fileArray.map((_, index) =>
      fileArray.slice(0, index).reduce((sum, file) => sum + file.data.length, 0),
    );

    onProgress({ percent: 10, label: `Flashing ${kind.toUpperCase()} firmware` });
    await loader.writeFlash({
      fileArray,
      flashSize: "keep",
      flashMode: "keep",
      flashFreq: "keep",
      eraseAll: false,
      compress: true,
      reportProgress: (fileIndex, written) => {
        const totalWritten = bytesBeforeFile[fileIndex] + written;
        onProgress({ percent: 10 + Math.round((totalWritten / totalBytes) * 82), label: "Writing firmware" });
      },
    });
    onProgress({ percent: 94, label: "Restarting device" });
    await loader.after("hard_reset");
    await transport.disconnect();
    return { chipName, deviceMac, manifest, port };
  } catch (error) {
    await transport.disconnect().catch(() => undefined);
    throw error;
  }
}

async function exchangeRuntimeCommand(port: SerialPort, command: string): Promise<DeviceInfo> {
  await delay(1400);
  await port.open({ baudRate: 115200 });

  // Reopen in normal application mode. RTS drives EN on common CP210x/CH340
  // ESP32 boards; keeping DTR low leaves GPIO0 high so the firmware boots
  // instead of returning to the ROM downloader.
  await port.setSignals({ dataTerminalReady: false, requestToSend: true });
  await delay(120);
  await port.setSignals({ dataTerminalReady: false, requestToSend: false });
  await delay(1000);

  const writer = port.writable?.getWriter();
  const reader = port.readable?.getReader();
  if (!writer || !reader) throw new Error("Unable to open the ESP32 serial connection.");

  try {
    await writer.write(new TextEncoder().encode(`${command}\n`));
    const decoder = new TextDecoder();
    let buffer = "";
    const deadline = Date.now() + 7000;
    while (Date.now() < deadline) {
      const remaining = Math.max(100, deadline - Date.now());
      const result = await Promise.race([
        reader.read(),
        delay(remaining).then(() => ({ done: true, value: undefined })),
      ]);
      if (result.done) break;
      buffer += decoder.decode(result.value, { stream: true });
      for (const line of buffer.split(/\r?\n/)) {
        if (!line.startsWith("{")) continue;
        try {
          const parsed = JSON.parse(line) as { event?: string } & DeviceInfo;
          if (parsed.event === "device_info" || parsed.event === "configured") return parsed;
        } catch {
          // Ignore boot output that is not complete JSON.
        }
      }
    }
    throw new Error("The device did not return its identity. Try reconnecting and flashing again.");
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
    writer.releaseLock();
    await port.close().catch(() => undefined);
  }
}

export const configurePod = (port: SerialPort, parentMac: string) =>
  exchangeRuntimeCommand(port, `PARENT:${parentMac}`);
