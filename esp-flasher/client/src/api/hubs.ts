import { http } from "./http";
import type { FlashRecord, Hub, Pod } from "../types";

export const hubsApi = {
  async list() {
    return (await http.get<{ data: Hub[] }>("/api/hubs")).data;
  },
  async save(input: Pick<Hub, "macAddress" | "firmwareVersion">) {
    return (await http.post<{ data: Hub }>("/api/hubs", input)).data;
  },
  remove: (id: number) => http.delete(`/api/hubs/${id}`),
};

export const flashRecordsApi = {
  async list() {
    return (await http.get<{ data: FlashRecord[] }>("/api/flash-records")).data;
  },
  async create(input: Omit<FlashRecord, "id" | "createdAt" | "parentHub">) {
    return (await http.post<{ data: FlashRecord }>("/api/flash-records", input)).data;
  },
};

export const podsApi = {
  async list() {
    return (await http.get<{ data: Pod[] }>("/api/pods")).data;
  },
  async save(input: Pick<Pod, "macAddress" | "parentHubId" | "firmwareVersion">) {
    return (await http.post<{ data: Pod }>("/api/pods", input)).data;
  },
  remove: (id: number) => http.delete(`/api/pods/${id}`),
};
