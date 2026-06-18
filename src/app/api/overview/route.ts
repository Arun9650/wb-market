import { NextResponse } from "next/server";
import { appdb } from "@/lib/appdb";
import { abbyHealth } from "@/lib/abby";

export const dynamic = "force-dynamic";

// GET /api/overview — top-line stats for the dashboard home.
export async function GET() {
  const [
    automations,
    enabled,
    triggers,
    triggers24h,
    draftPosts,
    lastRun,
    health,
    bySeverity,
  ] = await Promise.all([
    appdb.automation.count(),
    appdb.automation.count({ where: { enabled: true } }),
    appdb.triggerEvent.count(),
    appdb.triggerEvent.count({
      where: { createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) } },
    }),
    appdb.generatedPost.count({ where: { status: "draft" } }),
    appdb.runLog.findFirst({ orderBy: { startedAt: "desc" } }),
    abbyHealth(),
    appdb.triggerEvent.groupBy({ by: ["detector"], _count: true }),
  ]);

  const assets = await appdb.automation.findMany({
    distinct: ["asset"],
    select: { asset: true },
  });

  return NextResponse.json({
    automations,
    enabled,
    assets: assets.length,
    triggers,
    triggers24h,
    draftPosts,
    lastRun: lastRun
      ? {
          startedAt: lastRun.startedAt,
          finishedAt: lastRun.finishedAt,
          ok: lastRun.ok,
          triggersFired: lastRun.triggersFired,
          assetsScanned: lastRun.assetsScanned,
          error: lastRun.error,
        }
      : null,
    abby: health,
    byDetector: Object.fromEntries(bySeverity.map((b) => [b.detector, b._count])),
  });
}
