import { NextRequest, NextResponse } from "next/server";
import { appdb } from "@/lib/appdb";

export const dynamic = "force-dynamic";

// GET /api/automations — list automations with trigger counts.
export async function GET() {
  const automations = await appdb.automation.findMany({
    orderBy: [{ asset: "asc" }, { detector: "asc" }],
    include: { _count: { select: { triggers: true } } },
  });
  return NextResponse.json(
    automations.map((a) => ({
      id: a.id,
      asset: a.asset,
      detector: a.detector,
      enabled: a.enabled,
      config: JSON.parse(a.config || "{}"),
      lastRunAt: a.lastRunAt,
      triggerCount: a._count.triggers,
    }))
  );
}

// PATCH /api/automations — toggle enabled or update config. Body: { id, enabled?, config? }
export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, enabled, config } = body ?? {};
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (typeof enabled === "boolean") data.enabled = enabled;
  if (config && typeof config === "object") data.config = JSON.stringify(config);

  const updated = await appdb.automation.update({ where: { id }, data });
  return NextResponse.json({ id: updated.id, enabled: updated.enabled });
}
