import { NextResponse } from "next/server";
import { runDetectionCycle } from "@/lib/runDetection";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// POST /api/detect — run one detection cycle on demand (the "Run now" button).
export async function POST() {
  const summary = await runDetectionCycle();
  return NextResponse.json(summary, { status: summary.ok ? 200 : 500 });
}
