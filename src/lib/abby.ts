import { Pool } from "pg";
import type { AssetMeta, DailyBar, ClientContext } from "./types";

// Read-only connection pool to the abby-prod-v2 analytics Postgres DB.
// We ONLY issue SELECTs here.
const globalForAbby = globalThis as unknown as { abbyPool?: Pool };

function getPool(): Pool {
  if (globalForAbby.abbyPool) return globalForAbby.abbyPool;
  const connectionString = process.env.ABBY_DATABASE_URL;
  if (!connectionString) {
    throw new Error("ABBY_DATABASE_URL is not set (read-only abby-prod-v2 DSN).");
  }
  const pool = new Pool({
    connectionString,
    max: 4,
    ssl: connectionString.includes("rds.amazonaws.com")
      ? { rejectUnauthorized: false }
      : undefined,
  });
  globalForAbby.abbyPool = pool;
  return pool;
}

const num = (v: unknown): number => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "0"));
  return Number.isFinite(n) ? n : 0;
};

/** Distinct FX assets that have candle data. Drives the auto-detected universe. */
export async function discoverAssets(): Promise<AssetMeta[]> {
  const { rows } = await getPool().query(
    `SELECT DISTINCT base, quote
       FROM "CandleStick"
      WHERE tf::text = 'M1'
      ORDER BY base, quote`
  );
  return rows.map((r) => ({
    base: r.base,
    quote: r.quote,
    asset: `${r.base}/${r.quote}`,
  }));
}

/**
 * Aggregate M1 candles into daily OHLC (UTC days) using mid prices.
 * Returns oldest-first. `lookbackDays` bounds the scan window.
 */
export async function getDailyBars(
  base: string,
  quote: string,
  lookbackDays: number
): Promise<DailyBar[]> {
  const since = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  const { rows } = await getPool().query(
    `WITH bars AS (
        SELECT date_trunc('day', date_open AT TIME ZONE 'UTC') AS day,
               date_open,
               (open_bid  + open_ask)  / 2.0 AS o,
               (high_bid  + high_ask)  / 2.0 AS h,
               (low_bid   + low_ask)   / 2.0 AS l,
               (close_bid + close_ask) / 2.0 AS c
          FROM "CandleStick"
         WHERE tf::text = 'M1' AND base = $1 AND quote = $2 AND date_open >= $3
      )
      SELECT day,
             (array_agg(o ORDER BY date_open ASC))[1]  AS open,
             max(h)                                     AS high,
             min(l)                                     AS low,
             (array_agg(c ORDER BY date_open DESC))[1] AS close
        FROM bars
       GROUP BY day
       ORDER BY day ASC`,
    [base, quote, since.toISOString()]
  );
  return rows.map((r) => ({
    t: new Date(r.day).toISOString().slice(0, 10),
    open: num(r.open),
    high: num(r.high),
    low: num(r.low),
    close: num(r.close),
  }));
}

/**
 * Aggregate the latest Analytic snapshot across all companies (real books) and
 * the aggregate book exposure to `exposureCurrency` (the triggered pair's base).
 */
export async function getClientContext(
  exposureCurrency: string
): Promise<ClientContext> {
  const pool = getPool();

  // Latest analytic row per company.
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (company_id)
            company_id, date_open, pnl_1d, pnl_1w, pnl_1m, nop_now, book_real
       FROM "Analytic"
      ORDER BY company_id, date_open DESC`
  );

  let pnl1d = 0,
    pnl1w = 0,
    pnl1m = 0,
    nopNow = 0,
    inProfit = 0,
    inLoss = 0,
    best = -Infinity,
    worst = Infinity,
    assetExposureUsd = 0;
  let asOf = "";

  for (const r of rows) {
    const d1 = num(r.pnl_1d);
    pnl1d += d1;
    pnl1w += num(r.pnl_1w);
    pnl1m += num(r.pnl_1m);
    nopNow += num(r.nop_now);
    if (d1 > 0) inProfit++;
    else if (d1 < 0) inLoss++;
    best = Math.max(best, d1);
    worst = Math.min(worst, d1);
    if (r.date_open && (!asOf || r.date_open > asOf)) asOf = r.date_open;

    // book_real is a JSON object { currency: usdAmount }.
    const book = r.book_real ?? {};
    if (book && typeof book === "object" && exposureCurrency in book) {
      assetExposureUsd += num((book as Record<string, unknown>)[exposureCurrency]);
    }
  }

  const companies = rows.length;
  return {
    asOf: asOf ? new Date(asOf).toISOString() : new Date().toISOString(),
    companies,
    pnl1d,
    pnl1w,
    pnl1m,
    nopNow,
    companiesInProfit1d: inProfit,
    companiesInLoss1d: inLoss,
    bestPnl1d: companies ? best : 0,
    worstPnl1d: companies ? worst : 0,
    assetExposureUsd,
    assetExposureCurrency: exposureCurrency,
  };
}

/** Lightweight connectivity check for the dashboard health card. */
export async function abbyHealth(): Promise<{ ok: boolean; latestCandle: string | null }> {
  try {
    const { rows } = await getPool().query(
      `SELECT max(date_open) AS latest FROM "CandleStick"`
    );
    return { ok: true, latestCandle: rows[0]?.latest ? new Date(rows[0].latest).toISOString() : null };
  } catch {
    return { ok: false, latestCandle: null };
  }
}
