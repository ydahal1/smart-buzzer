import { NextResponse } from "next/server";
import loudness from "loudness";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [volume, muted] = await Promise.all([
      loudness.getVolume(),
      loudness.getMuted(),
    ]);

    return NextResponse.json(
      { volume, muted },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unable to read Windows system volume:", error);
    return NextResponse.json(
      { error: "System volume unavailable" },
      { status: 503 },
    );
  }
}
