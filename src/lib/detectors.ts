import type { DailyBar, DetectionResult, DetectorKind } from "./types";
import { pctReturns, mean, stdev, realizedVol, round } from "./indicators";

// Default thresholds per detector. Stored (and overridable) per-automation as a
// JSON string in Automation.config. Tunable from the dashboard later.
export const DEFAULT_CONFIG: Record<DetectorKind, Record<string, number>> = {
  // A single day's move that is statistically extreme vs recent days.
  SHARP_MOVE: { zThreshold: 2.5, minAbsPct: 0.8, volWindow: 20 },
  // The gold pattern: down hard one day, back up a similar amount the next.
  ROUND_TRIP: { zThreshold: 1.4, minAbsPct: 0.7, symmetryTol: 0.45, volWindow: 20 },
  // Recent realized vol spiking above its longer-run baseline.
  HIGH_VOL: { shortWindow: 5, longWindow: 30, ratio: 1.8 },
  // Unusually quiet/compressed: realized vol collapsed vs baseline.
  FLAT: { shortWindow: 5, longWindow: 30, ratio: 0.55, maxAbsPct: 0.5 },
};

function cfg(detector: DetectorKind, override: Record<string, number>): Record<string, number> {
  return { ...DEFAULT_CONFIG[detector], ...override };
}

function seriesOf(bars: DailyBar[]): { t: string; close: number }[] {
  return bars.map((b) => ({ t: b.t, close: round(b.close, 6) }));
}

function fmtPct(x: number): string {
  return `${x >= 0 ? "+" : ""}${round(x, 2)}%`;
}

/** zScore of `value` relative to the distribution `sample` (excludes value itself). */
function zScore(value: number, sample: number[]): number {
  const s = stdev(sample);
  if (s === 0) return 0;
  return (value - mean(sample)) / s;
}

type DetectorFn = (
  asset: string,
  bars: DailyBar[],
  config: Record<string, number>
) => DetectionResult | null;

const NO = (asset: string, detector: DetectorKind): DetectionResult => ({
  fired: false,
  detector,
  asset,
  marketDay: "",
  dedupeKey: "",
  headline: "",
  severity: "info",
  metrics: {},
  series: [],
});

const sharpMove: DetectorFn = (asset, bars, raw) => {
  const c = cfg("SHARP_MOVE", raw);
  if (bars.length < c.volWindow + 2) return null;
  const closes = bars.map((b) => b.close);
  const rets = pctReturns(closes);
  const latest = rets[rets.length - 1];
  const baseline = rets.slice(-1 - c.volWindow, -1); // window before latest
  const z = zScore(latest, baseline);
  if (Math.abs(z) < c.zThreshold || Math.abs(latest) < c.minAbsPct) return null;
  const marketDay = bars[bars.length - 1].t;
  const sev = Math.abs(z) >= 4 ? "major" : Math.abs(z) >= 3 ? "notable" : "info";
  return {
    fired: true,
    detector: "SHARP_MOVE",
    asset,
    marketDay,
    dedupeKey: `${asset}:SHARP_MOVE:${marketDay}`,
    headline: `${asset} sharp move ${fmtPct(latest)} in a day (${round(z, 1)}σ)`,
    severity: sev,
    metrics: { changePct: round(latest, 3), zScore: round(z, 2), baselineVol: round(stdev(baseline), 3) },
    series: seriesOf(bars),
  };
};

const roundTrip: DetectorFn = (asset, bars, raw) => {
  const c = cfg("ROUND_TRIP", raw);
  if (bars.length < c.volWindow + 3) return null;
  const closes = bars.map((b) => b.close);
  const rets = pctReturns(closes);
  const r2 = rets[rets.length - 1]; // latest day
  const r1 = rets[rets.length - 2]; // prior day
  if (Math.sign(r1) === Math.sign(r2) || r1 === 0 || r2 === 0) return null;
  const a1 = Math.abs(r1);
  const a2 = Math.abs(r2);
  if (a1 < c.minAbsPct || a2 < c.minAbsPct) return null;
  const symmetry = Math.abs(a1 - a2) / Math.max(a1, a2);
  if (symmetry > c.symmetryTol) return null;
  const baseline = rets.slice(-2 - c.volWindow, -2);
  const z1 = zScore(r1, baseline);
  const z2 = zScore(r2, baseline);
  if (Math.abs(z1) < c.zThreshold || Math.abs(z2) < c.zThreshold) return null;
  const marketDay = bars[bars.length - 1].t;
  const dir = r1 < 0 ? "down then up" : "up then down";
  const maxZ = Math.max(Math.abs(z1), Math.abs(z2));
  const sev = maxZ >= 3.5 ? "major" : maxZ >= 2.5 ? "notable" : "info";
  return {
    fired: true,
    detector: "ROUND_TRIP",
    asset,
    marketDay,
    dedupeKey: `${asset}:ROUND_TRIP:${marketDay}`,
    headline: `${asset} round-trip ${dir}: ${fmtPct(r1)} then ${fmtPct(r2)}`,
    severity: sev,
    metrics: {
      day1Pct: round(r1, 3),
      day2Pct: round(r2, 3),
      symmetry: round(1 - symmetry, 3),
      z1: round(z1, 2),
      z2: round(z2, 2),
    },
    series: seriesOf(bars),
  };
};

const highVol: DetectorFn = (asset, bars, raw) => {
  const c = cfg("HIGH_VOL", raw);
  if (bars.length < c.longWindow + 2) return null;
  const rets = pctReturns(bars.map((b) => b.close));
  const shortV = realizedVol(rets, c.shortWindow);
  const longV = realizedVol(rets, c.longWindow);
  if (longV === 0) return null;
  const ratio = shortV / longV;
  if (ratio < c.ratio) return null;
  const marketDay = bars[bars.length - 1].t;
  const sev = ratio >= 2.6 ? "major" : ratio >= 2.1 ? "notable" : "info";
  return {
    fired: true,
    detector: "HIGH_VOL",
    asset,
    marketDay,
    dedupeKey: `${asset}:HIGH_VOL:${marketDay}`,
    headline: `${asset} volatility spike: ${round(ratio, 1)}× its ${c.longWindow}d baseline`,
    severity: sev,
    metrics: { shortVol: round(shortV, 3), longVol: round(longV, 3), ratio: round(ratio, 2) },
    series: seriesOf(bars),
  };
};

const flat: DetectorFn = (asset, bars, raw) => {
  const c = cfg("FLAT", raw);
  if (bars.length < c.longWindow + 2) return null;
  const rets = pctReturns(bars.map((b) => b.close));
  const shortV = realizedVol(rets, c.shortWindow);
  const longV = realizedVol(rets, c.longWindow);
  if (longV === 0) return null;
  const ratio = shortV / longV;
  const maxAbs = Math.max(...rets.slice(-c.shortWindow).map((r) => Math.abs(r)));
  if (ratio > c.ratio || maxAbs > c.maxAbsPct) return null;
  const marketDay = bars[bars.length - 1].t;
  return {
    fired: true,
    detector: "FLAT",
    asset,
    marketDay,
    dedupeKey: `${asset}:FLAT:${marketDay}`,
    headline: `${asset} gone flat: ${round(ratio * 100, 0)}% of normal range over ${c.shortWindow}d`,
    severity: "notable",
    metrics: { shortVol: round(shortV, 3), longVol: round(longV, 3), ratio: round(ratio, 2), maxAbsPct: round(maxAbs, 3) },
    series: seriesOf(bars),
  };
};

const REGISTRY: Record<DetectorKind, DetectorFn> = {
  SHARP_MOVE: sharpMove,
  ROUND_TRIP: roundTrip,
  HIGH_VOL: highVol,
  FLAT: flat,
};

/** Evaluate one detector. Returns a non-fired result rather than throwing on too-little data. */
export function runDetector(
  detector: DetectorKind,
  asset: string,
  bars: DailyBar[],
  config: Record<string, number>
): DetectionResult {
  const fn = REGISTRY[detector];
  const res = fn(asset, bars, config);
  return res ?? NO(asset, detector);
}
