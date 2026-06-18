"use client";

import { useEffect, useState, useCallback } from "react";
import { Play, RefreshCw } from "lucide-react";
import { StatCard } from "@/components/ui";

interface Overview {
  automations: number;
  enabled: number;
  assets: number;
  triggers: number;
  triggers24h: number;
  draftPosts: number;
  lastRun: null | {
    startedAt: string;
    finishedAt: string | null;
    ok: boolean;
    triggersFired: number;
    assetsScanned: number;
    error?: string | null;
  };
  abby: { ok: boolean; latestCandle: string | null };
  byDetector: Record<string, number>;
}

export default function OverviewPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<string>("");

  const load = useCallback(async () => {
    const r = await fetch("/api/overview", { cache: "no-store" });
    setData(await r.json());
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const runNow = async () => {
    setRunning(true);
    setMsg("");
    try {
      const r = await fetch("/api/detect", { method: "POST" });
      const s = await r.json();
      setMsg(
        s.ok
          ? `Cycle done: scanned ${s.assetsScanned} assets, ${s.triggersFired} triggers, ${s.postsCreated} posts.`
          : `Cycle failed: ${s.error}`
      );
      await load();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Overview</h1>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Monitoring FX markets · composing client-PnL social posts on every trigger
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn" onClick={load}>
            <RefreshCw size={14} style={{ display: "inline", marginRight: 6 }} />
            Refresh
          </button>
          <button className="btn btn-accent" onClick={runNow} disabled={running}>
            <Play size={14} style={{ display: "inline", marginRight: 6 }} />
            {running ? "Running…" : "Run detection now"}
          </button>
        </div>
      </header>

      {msg && (
        <div className="panel p-3 mb-4 text-sm" style={{ borderColor: "var(--accent)" }}>
          {msg}
        </div>
      )}

      {!data ? (
        <div style={{ color: "var(--muted)" }}>Loading…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <StatCard
              label="Automations live"
              value={`${data.enabled}/${data.automations}`}
              sub={`${data.assets} assets × 4 detectors`}
              accent
            />
            <StatCard label="Triggers (24h)" value={data.triggers24h} sub={`${data.triggers} all-time`} />
            <StatCard label="Posts awaiting review" value={data.draftPosts} sub="draft status" />
            <StatCard
              label="Market data"
              value={data.abby.ok ? "Connected" : "Down"}
              sub={
                data.abby.latestCandle
                  ? `latest candle ${new Date(data.abby.latestCandle).toUTCString()}`
                  : "abby-prod-v2"
              }
            />
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <div className="panel p-4">
              <h2 className="font-semibold mb-3">Last detection cycle</h2>
              {data.lastRun ? (
                <div className="text-sm space-y-1" style={{ color: "var(--muted)" }}>
                  <div>
                    Started: {new Date(data.lastRun.startedAt).toLocaleString()}{" "}
                    {data.lastRun.ok ? (
                      <span className="pos">· ok</span>
                    ) : (
                      <span className="neg">· failed</span>
                    )}
                  </div>
                  <div>Assets scanned: {data.lastRun.assetsScanned}</div>
                  <div>Triggers fired: {data.lastRun.triggersFired}</div>
                  {data.lastRun.error && <div className="neg">Error: {data.lastRun.error}</div>}
                </div>
              ) : (
                <div className="text-sm" style={{ color: "var(--muted)" }}>
                  No runs yet. Click “Run detection now”.
                </div>
              )}
            </div>

            <div className="panel p-4">
              <h2 className="font-semibold mb-3">Triggers by type</h2>
              <div className="space-y-2">
                {["SHARP_MOVE", "ROUND_TRIP", "HIGH_VOL", "FLAT"].map((d) => (
                  <div key={d} className="flex justify-between text-sm">
                    <span style={{ color: "var(--muted)" }}>{d.replace("_", " ")}</span>
                    <span className="font-mono">{data.byDetector[d] ?? 0}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel p-3 mt-4 text-xs" style={{ color: "var(--muted)" }}>
            Posting mode: <b style={{ color: "var(--accent)" }}>draft + approve</b> (auto-post stubbed,
            flip <code>AUTO_POST=true</code> once platform APIs are wired). Schedule a cycle with{" "}
            <code>npm run scheduler</code>.
          </div>
        </>
      )}
    </div>
  );
}
