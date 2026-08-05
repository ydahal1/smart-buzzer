import { NextRequest, NextResponse } from "next/server";
import {
  getState,
  getSerialPort,
  broadcast,
  saveNames,
  STALE_MS,
} from "@/lib/hub";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await req.json()) as { name?: string };
  const trimmedName = body.name?.trim();
  if (!trimmedName)
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  const name = trimmedName.toUpperCase();
  if (name.length > 10) {
    return NextResponse.json(
      { error: "Name must be 10 characters or fewer" },
      { status: 400 },
    );
  }

  const s = getState();
  const now = Date.now();

  // Duplicate name check (case-insensitive, skip self)
  const conflictId = Object.entries(s.playerNames).find(
    ([mac, n]) => mac !== id && n.toLowerCase() === name.toLowerCase(),
  )?.[0];

  if (conflictId) {
    const alive =
      s.lastSeen[conflictId] && now - s.lastSeen[conflictId] < STALE_MS;
    if (alive) {
      return NextResponse.json(
        { error: `"${name}" is already taken by an active pod` },
        { status: 409 },
      );
    }
    // Dead pod held that name — evict it
    delete s.playerNames[conflictId];
    delete s.lastSeen[conflictId];
    delete s.battery[conflictId];
    broadcast({ event: "pod_removed", id: conflictId });
  }

  s.playerNames[id] = name;
  saveNames(s.playerNames);

  const serial = getSerialPort();
  if (serial?.isOpen) serial.write(`NAME:${id}:${name}\n`);

  broadcast({ event: "rename", id, name });
  return NextResponse.json({ status: "ok", id, name });
}
