import { NextRequest, NextResponse } from "next/server";
import { appdb } from "@/lib/appdb";
import { publish, autoPostEnabled } from "@/lib/poster";
import type { Platform } from "@/lib/types";

export const dynamic = "force-dynamic";

// PATCH /api/posts/:id — review actions. Body: { action: "approve" | "reject" | "edit", body? }
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const { action, body } = (await req.json()) ?? {};
  const post = await appdb.generatedPost.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (action === "edit" && typeof body === "string") {
    const updated = await appdb.generatedPost.update({ where: { id }, data: { body } });
    return NextResponse.json({ id: updated.id, body: updated.body });
  }

  if (action === "reject") {
    const updated = await appdb.generatedPost.update({
      where: { id },
      data: { status: "rejected", reviewedAt: new Date() },
    });
    return NextResponse.json({ id: updated.id, status: updated.status });
  }

  if (action === "approve") {
    const outcome = await publish(post.platform as Platform, post.body);
    const status = outcome.posted ? "posted" : outcome.ok ? "approved" : "failed";
    const updated = await appdb.generatedPost.update({
      where: { id },
      data: {
        status,
        reviewedAt: new Date(),
        postedAt: outcome.posted ? new Date() : null,
        postResult: JSON.stringify(outcome),
      },
    });
    return NextResponse.json({
      id: updated.id,
      status: updated.status,
      autoPost: autoPostEnabled(),
      outcome,
    });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
