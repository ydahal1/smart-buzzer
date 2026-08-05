import { NextResponse } from 'next/server';
import { getState, getSerialPort, broadcast } from '@/lib/hub';

export async function POST() {
  const serial = getSerialPort();
  if (serial?.isOpen) serial.write('RESET\n');

  const state = getState();
  state.winner = null;
  state.locked = false;
  broadcast({ event: 'reset' });

  return NextResponse.json({ status: 'ok' });
}
