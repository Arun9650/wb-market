import { appdb } from "./appdb";
import { getDailyBars, getClientContext } from "./abby";
import { runDetector } from "./detectors";
import { generatePosts } from "./generatePost";
import { renderTriggerChartSvg } from "./renderChart";
import type { DetectorKind, DailyBar } from "./types";

const LOOKBACK_DAYS = Number(process.env.LOOKBACK_DAYS || 45);

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Drop a trailing partial (current UTC day) bar so detectors see completed days. */
function completedBars(bars: DailyBar[]): DailyBar[] {
  if (bars.length && bars[bars.length - 1].t === todayUtc()) return bars.slice(0, -1);
  return bars;
}

export interface RunSummary {
  runId: string;
  assetsScanned: number;
  triggersFired: number;
  postsCreated: number;
  ok: boolean;
  error?: string;
}

/**
 * One detection cycle: evaluate every enabled automation, persist new triggers
 * and their generated draft posts. Idempotent via TriggerEvent.dedupeKey.
 */
export async function runDetectionCycle(): Promise<RunSummary> {
  const run = await appdb.runLog.create({ data: {} });
  let triggersFired = 0;
  let postsCreated = 0;
  const scannedAssets = new Set<string>();

  try {
    const automations = await appdb.automation.findMany({ where: { enabled: true } });

    // Fetch daily bars once per asset, client context once per base currency.
    const barsCache = new Map<string, DailyBar[]>();
    const ctxCache = new Map<string, Awaited<ReturnType<typeof getClientContext>>>();

    for (const a of automations) {
      scannedAssets.add(a.asset);

      if (!barsCache.has(a.asset)) {
        const bars = completedBars(await getDailyBars(a.base, a.quote, LOOKBACK_DAYS));
        barsCache.set(a.asset, bars);
      }
      const bars = barsCache.get(a.asset)!;

      let config: Record<string, number> = {};
      try {
        config = JSON.parse(a.config || "{}");
      } catch {
        config = {};
      }

      const result = runDetector(a.detector as DetectorKind, a.asset, bars, config);
      await appdb.automation.update({
        where: { id: a.id },
        data: { lastRunAt: new Date() },
      });

      if (!result.fired) continue;

      // Idempotency: skip if this exact event already recorded.
      const existing = await appdb.triggerEvent.findUnique({
        where: { dedupeKey: result.dedupeKey },
      });
      if (existing) continue;

      if (!ctxCache.has(a.base)) {
        ctxCache.set(a.base, await getClientContext(a.base));
      }
      const ctx = ctxCache.get(a.base)!;

      const drafts = await generatePosts(result, ctx);

      const chartSvg = renderTriggerChartSvg({
        asset: result.asset,
        detector: result.detector,
        headline: result.headline,
        marketDay: result.marketDay,
        metrics: result.metrics,
        series: result.series,
        clientContext: ctx,
      });

      await appdb.triggerEvent.create({
        data: {
          automationId: a.id,
          asset: a.asset,
          detector: a.detector,
          dedupeKey: result.dedupeKey,
          headline: result.headline,
          severity: result.severity,
          metrics: JSON.stringify(result.metrics),
          series: JSON.stringify(result.series),
          clientContext: JSON.stringify(ctx),
          chartSvg,
          marketDay: new Date(`${result.marketDay}T00:00:00Z`),
          posts: {
            create: drafts.map((d) => ({
              platform: d.platform,
              body: d.body,
              status: "draft",
              postResult: JSON.stringify({ source: d.source }),
            })),
          },
        },
      });

      triggersFired++;
      postsCreated += drafts.length;
    }

    const summary: RunSummary = {
      runId: run.id,
      assetsScanned: scannedAssets.size,
      triggersFired,
      postsCreated,
      ok: true,
    };
    await appdb.runLog.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        assetsScanned: scannedAssets.size,
        triggersFired,
        postsCreated,
        ok: true,
        notes: `${automations.length} automations evaluated`,
      },
    });
    return summary;
  } catch (err) {
    const message = (err as Error).message;
    await appdb.runLog.update({
      where: { id: run.id },
      data: { finishedAt: new Date(), ok: false, error: message },
    });
    return {
      runId: run.id,
      assetsScanned: scannedAssets.size,
      triggersFired,
      postsCreated,
      ok: false,
      error: message,
    };
  }
}
