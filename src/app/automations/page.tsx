"use client";

import { useEffect, useState, useCallback } from "react";
import { DetectorChip } from "@/components/ui";

interface Automation {
  id: string;
  asset: string;
  detector: string;
  enabled: boolean;
  config: Record<string, number>;
  lastRunAt: string | null;
  triggerCount: number;
}

export default function AutomationsPage() {
  const [items, setItems] = useState<Automation[]>([]);

  const load = useCallback(async () => {
    const r = await fetch("/api/automations", { cache: "no-store" });
    setItems(await r.json());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (a: Automation) => {
    await fetch("/api/automations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id, enabled: !a.enabled }),
    });
    await load();
  };

  const byAsset = items.reduce<Record<string, Automation[]>>((acc, a) => {
    (acc[a.asset] ??= []).push(a);
    return acc;
  }, {});

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Automations</h1>
      <p className="text-sm mb-6" style={{ color: "var(--muted)" }}>
        One automation per asset × detector. Toggle to pause. Thresholds live in each row’s config.
      </p>

      {Object.keys(byAsset).length === 0 ? (
        <div className="panel p-6 text-center" style={{ color: "var(--muted)" }}>
          No automations seeded yet. Run <code>npm run seed</code>.
        </div>
      ) : (
        <div className="space-y-3">
          {Object.entries(byAsset).map(([asset, rows]) => (
            <div key={asset} className="panel p-4">
              <div className="font-semibold mb-3">{asset}</div>
              <div className="grid md:grid-cols-2 gap-2">
                {rows.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-lg p-2"
                    style={{ background: "var(--panel2)", border: "1px solid var(--border)" }}
                  >
                    <div className="flex items-center gap-2">
                      <DetectorChip detector={a.detector} />
                      <span className="text-xs" style={{ color: "var(--muted)" }}>
                        {a.triggerCount} fired
                        {a.lastRunAt ? ` · ran ${new Date(a.lastRunAt).toLocaleDateString()}` : ""}
                      </span>
                    </div>
                    <button
                      className={`btn ${a.enabled ? "btn-green" : ""}`}
                      onClick={() => toggle(a)}
                      title={Object.entries(a.config)
                        .map(([k, v]) => `${k}=${v}`)
                        .join(", ")}
                    >
                      {a.enabled ? "Live" : "Paused"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
