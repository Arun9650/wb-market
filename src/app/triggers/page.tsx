"use client";

import { useEffect, useState } from "react";
import { DetectorChip, SeverityDot, Sparkline, DETECTOR_META, PlatformBadge } from "@/components/ui";

interface Trigger {
  id: string;
  asset: string;
  detector: string;
  headline: string;
  severity: string;
  metrics: Record<string, number>;
  series: { t: string; close: number }[];
  clientContext: {
    companies?: number;
    pnl1d?: number;
    companiesInProfit1d?: number;
    assetExposureUsd?: number;
    assetExposureCurrency?: string;
  };
  marketDay: string;
  createdAt: string;
  chartUrl: string | null;
  posts: { id: string; platform: string; body: string; status: string }[];
}

function usd(n?: number) {
  if (n == null) return "—";
  const s = n < 0 ? "-" : "+";
  const a = Math.abs(n);
  if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(1)}K`;
  return `${s}$${a.toFixed(0)}`;
}

export default function TriggersPage() {
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/triggers?limit=100", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setTriggers(d);
        setLoading(false);
      });
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Trigger feed</h1>
      <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
        Every market condition that fired, with the client-PnL snapshot captured at that moment.
      </p>

      {loading ? (
        <div style={{ color: "var(--muted)" }}>Loading…</div>
      ) : triggers.length === 0 ? (
        <div className="panel p-6 text-center" style={{ color: "var(--muted)" }}>
          No triggers yet. Run a detection cycle from the Overview page.
        </div>
      ) : (
        <div className="space-y-3">
          {triggers.map((t) => {
            const color = DETECTOR_META[t.detector]?.color ?? "#d4a531";
            const pnl = t.clientContext.pnl1d ?? 0;
            return (
              <div key={t.id} className="panel p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <SeverityDot severity={t.severity} />
                      <span className="font-semibold">{t.asset}</span>
                      <DetectorChip detector={t.detector} />
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        {new Date(t.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-sm mb-2">{t.headline}</div>
                    <div className="flex flex-wrap gap-3 text-xs" style={{ color: "var(--muted)" }}>
                      <span>
                        Clients 1d PnL:{" "}
                        <b className={pnl >= 0 ? "pos" : "neg"}>{usd(pnl)}</b>
                      </span>
                      <span>
                        {t.clientContext.companiesInProfit1d ?? 0}/{t.clientContext.companies ?? 0} books
                        green
                      </span>
                      <span>
                        {t.clientContext.assetExposureCurrency} exposure:{" "}
                        {usd(t.clientContext.assetExposureUsd)}
                      </span>
                      <span>{t.posts.length} posts drafted</span>
                    </div>
                  </div>
                  <div style={{ width: 200 }}>
                    <Sparkline data={t.series} color={color} />
                  </div>
                </div>

                {t.chartUrl && (
                  <a href={t.chartUrl} target="_blank" rel="noreferrer" title="Open social card">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={t.chartUrl}
                      alt={`${t.asset} market card`}
                      className="mt-3 rounded-xl w-full"
                      style={{ border: "1px solid var(--border)", maxWidth: 560 }}
                    />
                  </a>
                )}

                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  <span className="text-xs" style={{ color: "var(--muted)" }}>
                    Generated post card attached to:
                  </span>
                  {t.posts.map((p) => (
                    <PlatformBadge key={p.id} platform={p.platform} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
