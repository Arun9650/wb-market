"use client";

import { LineChart, Line, ResponsiveContainer, YAxis, Tooltip } from "recharts";

export const DETECTOR_META: Record<string, { label: string; color: string }> = {
  SHARP_MOVE: { label: "Sharp move", color: "#D9A000" },
  ROUND_TRIP: { label: "Round trip", color: "#00CEFF" },
  HIGH_VOL: { label: "High vol", color: "#F2555A" },
  FLAT: { label: "Flat", color: "#8E33FF" },
};

const SEVERITY_COLOR: Record<string, string> = {
  major: "#ff5d5d",
  notable: "#ff9f1c",
  info: "#8b97a7",
};

export function DetectorChip({ detector }: { detector: string }) {
  const m = DETECTOR_META[detector] ?? { label: detector, color: "#8b97a7" };
  return (
    <span className="chip" style={{ borderColor: m.color, color: m.color }}>
      {m.label}
    </span>
  );
}

export function SeverityDot({ severity }: { severity: string }) {
  return (
    <span
      title={severity}
      style={{
        display: "inline-block",
        width: 8,
        height: 8,
        borderRadius: 999,
        background: SEVERITY_COLOR[severity] ?? "#8b97a7",
      }}
    />
  );
}

export function PlatformBadge({ platform }: { platform: string }) {
  const labels: Record<string, string> = { x: "X", instagram: "Instagram", linkedin: "LinkedIn" };
  return <span className="chip">{labels[platform] ?? platform}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    draft: "#8b97a7",
    approved: "#5da9ff",
    posted: "#2ecc71",
    rejected: "#ff5d5d",
    failed: "#ff5d5d",
  };
  return (
    <span className="chip" style={{ borderColor: colors[status], color: colors[status] }}>
      {status}
    </span>
  );
}

export function Sparkline({
  data,
  color = "#00CEFF",
  height = 48,
}: {
  data: { t: string; close: number }[];
  color?: string;
  height?: number;
}) {
  if (!data || data.length < 2) return <div style={{ height, color: "var(--muted)" }}>—</div>;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 4, bottom: 4, left: 0, right: 0 }}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Tooltip
          contentStyle={{ background: "#121821", border: "1px solid #232c3b", fontSize: 12 }}
          labelFormatter={(l) => `Day ${l}`}
          formatter={(v: number) => [v.toFixed(5), "close"]}
        />
        <Line type="monotone" dataKey="close" stroke={color} dot={false} strokeWidth={1.8} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="panel p-4">
      <div className="text-xs uppercase tracking-wide" style={{ color: "var(--muted)" }}>
        {label}
      </div>
      <div
        className="text-2xl font-bold mt-1"
        style={{ color: accent ? "var(--accent)" : "var(--text)" }}
      >
        {value}
      </div>
      {sub && (
        <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>
          {sub}
        </div>
      )}
    </div>
  );
}
