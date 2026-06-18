// Pure statistics helpers for the detectors. No I/O.

/** Simple daily percentage returns from a close series. returns[i] = (c[i]/c[i-1]-1)*100 */
export function pctReturns(closes: number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    const prev = closes[i - 1];
    if (prev === 0) {
      out.push(0);
      continue;
    }
    out.push((closes[i] / prev - 1) * 100);
  }
  return out;
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Sample standard deviation (n-1). Returns 0 for <2 points. */
export function stdev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  const v = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1);
  return Math.sqrt(v);
}

/** Realized volatility = stdev of the last `window` daily returns (in % points). */
export function realizedVol(returns: number[], window: number): number {
  return stdev(returns.slice(-window));
}

/** Round a number to n decimals for clean storage/display. */
export function round(x: number, n = 2): number {
  const f = Math.pow(10, n);
  return Math.round(x * f) / f;
}

/** True-range style intraday range as % of close, per bar. */
export function rangePct(high: number, low: number, close: number): number {
  if (close === 0) return 0;
  return ((high - low) / close) * 100;
}
