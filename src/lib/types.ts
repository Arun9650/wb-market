// Shared types for the detection engine.

export type DetectorKind = "SHARP_MOVE" | "ROUND_TRIP" | "HIGH_VOL" | "FLAT";

export const DETECTOR_LABELS: Record<DetectorKind, string> = {
  SHARP_MOVE: "Sharp move",
  ROUND_TRIP: "Round trip (down then up)",
  HIGH_VOL: "High volatility",
  FLAT: "Flat / compression",
};

export const PLATFORMS = ["x", "instagram", "linkedin"] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface DailyBar {
  // UTC date at 00:00 for the day this bar covers.
  t: string; // ISO date, e.g. "2026-06-13"
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface AssetMeta {
  asset: string; // "XAU/USD"
  base: string; // "XAU"
  quote: string; // "USD"
}

// Result of evaluating one detector against an asset's daily series.
export interface DetectionResult {
  fired: boolean;
  detector: DetectorKind;
  asset: string;
  marketDay: string; // ISO date of the most recent completed bar
  dedupeKey: string;
  headline: string;
  severity: "info" | "notable" | "major";
  metrics: Record<string, number>;
  series: { t: string; close: number }[];
}

// Aggregate client performance snapshot used to ground the social post.
export interface ClientContext {
  asOf: string;
  companies: number;
  // Real-book aggregates (USD)
  pnl1d: number;
  pnl1w: number;
  pnl1m: number;
  nopNow: number; // net open positions notional (USD)
  companiesInProfit1d: number;
  companiesInLoss1d: number;
  bestPnl1d: number;
  worstPnl1d: number;
  // Aggregate book exposure to the triggered asset's base currency (USD).
  assetExposureUsd: number;
  assetExposureCurrency: string;
}
