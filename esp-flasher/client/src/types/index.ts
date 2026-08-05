export interface Hub {
  id: number;
  name: string;
  macAddress: string;
  firmwareVersion: string;
  lastFlashedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface FlashRecord {
  id: number;
  deviceType: "hub" | "pod";
  deviceMac: string | null;
  parentHubId: number | null;
  firmwareVersion: string;
  status: "success" | "failed";
  errorMessage: string | null;
  createdAt: string;
  parentHub?: Pick<Hub, "id" | "name" | "macAddress"> | null;
}

export interface Pod {
  id: number;
  name: string;
  macAddress: string;
  parentHubId: number | null;
  firmwareVersion: string;
  lastFlashedAt: string;
  createdAt: string;
  updatedAt: string;
  parentHub?: Pick<Hub, "id" | "name" | "macAddress"> | null;
}

export interface FirmwareManifest {
  name: string;
  version: string;
  chipFamily: string;
  parts: Array<{ path: string; offset: number }>;
}

export interface FlashProgress {
  percent: number;
  label: string;
}
