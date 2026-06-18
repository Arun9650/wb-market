import { NextRequest } from "next/server";
import { Resvg } from "@resvg/resvg-js";
import { appdb } from "@/lib/appdb";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// GET /api/triggers/:id/chart.png — the market card rasterized for social posting.
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const t = await appdb.triggerEvent.findUnique({ where: { id }, select: { chartSvg: true } });
  if (!t || !t.chartSvg) return new Response("not found", { status: 404 });

  const resvg = new Resvg(t.chartSvg, {
    fitTo: { mode: "width", value: 1200 },
    background: "#07090D",
  });
  const png = resvg.render().asPng();
  return new Response(Buffer.from(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
