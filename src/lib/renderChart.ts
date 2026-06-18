import type { DetectorKind, ClientContext } from "./types";
import { signedUsd, usd } from "./format";

// Generates a branded WhiteBeard "market card" SVG for a trigger: the price
// action with the trigger region highlighted plus a client-PnL stat strip.
// Pure string output (no native deps) — rasterized to PNG on demand via resvg.

const W = 1200;
const H = 675;

// abby-prod-v2 palette
const C = {
  bg: "#07090D",
  paper: "#11151C",
  neutral: "#161B24",
  text: "#EDF1F6",
  muted: "#919EAB",
  divider: "rgba(145,158,171,0.2)",
  primary: "#00CEFF",
  success: "#2FBE7E",
  error: "#F2555A",
  warning: "#D9A000",
};

const DETECTOR_COLOR: Record<DetectorKind, string> = {
  SHARP_MOVE: C.warning,
  ROUND_TRIP: C.primary,
  HIGH_VOL: C.error,
  FLAT: C.primary,
};

const DETECTOR_LABEL: Record<DetectorKind, string> = {
  SHARP_MOVE: "SHARP MOVE",
  ROUND_TRIP: "ROUND TRIP",
  HIGH_VOL: "HIGH VOLATILITY",
  FLAT: "FLAT / COMPRESSION",
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function highlightCount(detector: DetectorKind, metrics: Record<string, number>): number {
  if (detector === "ROUND_TRIP") return 2;
  if (detector === "SHARP_MOVE") return 1;
  // HIGH_VOL / FLAT shade the short window (default 5).
  return Math.round(metrics.shortWindow ?? 5) || 5;
}

export interface ChartInput {
  asset: string;
  detector: DetectorKind;
  headline: string;
  marketDay: string;
  metrics: Record<string, number>;
  series: { t: string; close: number }[];
  clientContext: ClientContext;
}

export function renderTriggerChartSvg(input: ChartInput): string {
  const { asset, detector, headline, marketDay, metrics, series, clientContext: ctx } = input;
  const color = DETECTOR_COLOR[detector] ?? C.primary;

  // Plot area
  const padL = 60;
  const padR = 60;
  const plotTop = 200;
  const plotBottom = 470;
  const plotW = W - padL - padR;
  const plotH = plotBottom - plotTop;

  const data = series.slice(-45);
  const closes = data.map((d) => d.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const yPad = range * 0.12;

  const x = (i: number) => padL + (data.length <= 1 ? 0 : (i / (data.length - 1)) * plotW);
  const y = (v: number) => plotBottom - ((v - (min - yPad)) / (range + 2 * yPad)) * plotH;

  const linePts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.close).toFixed(1)}`);
  const linePath = `M ${linePts.join(" L ")}`;
  const areaPath = `${linePath} L ${x(data.length - 1).toFixed(1)},${plotBottom} L ${x(0).toFixed(1)},${plotBottom} Z`;

  // Trigger highlight region (last N points)
  const hc = Math.min(highlightCount(detector, metrics), data.length - 1);
  const hiStartX = x(Math.max(0, data.length - 1 - hc));
  const hiEndX = x(data.length - 1);

  const markers = data
    .slice(-Math.max(hc, 1))
    .map((d, k) => {
      const idx = data.length - Math.max(hc, 1) + k;
      return `<circle cx="${x(idx).toFixed(1)}" cy="${y(d.close).toFixed(1)}" r="6" fill="${color}" stroke="${C.bg}" stroke-width="2"/>`;
    })
    .join("");

  const pnl = ctx.pnl1d ?? 0;
  const pnlColor = pnl >= 0 ? C.success : C.error;
  const greenColor = (ctx.companiesInProfit1d ?? 0) >= (ctx.companiesInLoss1d ?? 0) ? C.success : C.warning;

  const stat = (cx: number, label: string, value: string, vColor: string) => `
    <text x="${cx}" y="545" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="18" fill="${C.muted}" letter-spacing="1">${esc(label)}</text>
    <text x="${cx}" y="585" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="34" font-weight="700" fill="${vColor}">${esc(value)}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="20" fill="${C.paper}" stroke="${C.divider}"/>

  <!-- brand -->
  <text x="56" y="74" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="${C.primary}">◆ WhiteBeard</text>
  <text x="56" y="100" font-family="IBM Plex Mono, monospace" font-size="14" fill="${C.muted}">MARKET TRIGGER</text>

  <!-- detector chip -->
  <rect x="${W - 360}" y="52" width="304" height="34" rx="10" fill="${color}" fill-opacity="0.16"/>
  <text x="${W - 208}" y="75" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" font-weight="700" fill="${color}">${DETECTOR_LABEL[detector]}</text>

  <!-- title -->
  <text x="56" y="140" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="38" font-weight="700" fill="${C.text}">${esc(asset)}</text>
  <text x="56" y="174" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="21" fill="${C.muted}">${esc(headline.replace(asset, "").replace(/^[\s:·-]+/, ""))}</text>

  <!-- highlight band -->
  <rect x="${hiStartX.toFixed(1)}" y="${plotTop}" width="${(hiEndX - hiStartX).toFixed(1)}" height="${plotH}" fill="${color}" fill-opacity="0.06"/>

  <!-- price action -->
  <path d="${areaPath}" fill="url(#area)"/>
  <path d="${linePath}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  ${markers}

  <!-- divider above stats -->
  <line x1="56" y1="505" x2="${W - 56}" y2="505" stroke="${C.divider}"/>

  <!-- client stat strip -->
  ${stat(56, "CLIENTS 1-DAY PnL", signedUsd(pnl), pnlColor)}
  ${stat(360, "BOOKS IN PROFIT", `${ctx.companiesInProfit1d ?? 0} / ${ctx.companies ?? 0}`, greenColor)}
  ${stat(640, `${ctx.assetExposureCurrency ?? ""} EXPOSURE`, usd(ctx.assetExposureUsd ?? 0), C.text)}
  ${stat(920, "NET OPEN", usd(ctx.nopNow ?? 0), C.text)}

  <text x="${W - 56}" y="640" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="13" fill="${C.muted}">${esc(marketDay)}</text>
</svg>`;
}
