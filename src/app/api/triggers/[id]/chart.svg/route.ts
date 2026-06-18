import { NextRequest } from "next/server";
import { appdb } from "@/lib/appdb";

export const dynamic = "force-dynamic";

// GET /api/triggers/:id/chart.svg — the branded market card as SVG.
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const t = await appdb.triggerEvent.findUnique({ where: { id }, select: { chartSvg: true } });
  if (!t || !t.chartSvg) return new Response("not found", { status: 404 });
  return new Response(t.chartSvg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" },
  });
}
