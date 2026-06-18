import { NextRequest, NextResponse } from "next/server";
import { appdb } from "@/lib/appdb";

export const dynamic = "force-dynamic";

// GET /api/triggers?limit=50 — recent trigger events with their generated posts.
export async function GET(req: NextRequest) {
  const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") || 50), 200);
  const asset = req.nextUrl.searchParams.get("asset") || undefined;

  const triggers = await appdb.triggerEvent.findMany({
    where: asset ? { asset } : undefined,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { posts: { orderBy: { platform: "asc" } } },
  });

  return NextResponse.json(
    triggers.map((t) => ({
      id: t.id,
      asset: t.asset,
      detector: t.detector,
      headline: t.headline,
      severity: t.severity,
      metrics: JSON.parse(t.metrics || "{}"),
      series: JSON.parse(t.series || "[]"),
      clientContext: JSON.parse(t.clientContext || "{}"),
      hasChart: Boolean(t.chartSvg),
      chartUrl: t.chartSvg ? `/api/triggers/${t.id}/chart.png` : null,
      marketDay: t.marketDay,
      createdAt: t.createdAt,
      posts: t.posts.map((p) => ({
        id: p.id,
        platform: p.platform,
        body: p.body,
        status: p.status,
        postResult: JSON.parse(p.postResult || "{}"),
        reviewedAt: p.reviewedAt,
        postedAt: p.postedAt,
      })),
    }))
  );
}
