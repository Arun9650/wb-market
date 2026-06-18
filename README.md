# WhiteBeard Market Trigger

Automated service that monitors the FX assets WhiteBeard analyses, detects notable
market regimes, and — on each trigger — pulls aggregate client book/PnL from the
`abby-prod-v2` analytics DB and composes a social post (X / Instagram / LinkedIn)
about how clients are doing through that move. A web dashboard shows the
automations running, the trigger feed, and the draft posts awaiting approval.

## What it detects

Per asset (auto-discovered from the `CandleStick` table — currently 11 FX pairs incl.
XAU/USD gold, XAG/USD silver, the majors, BTC/ETH), four detectors run on daily bars
aggregated from M1 candles:

| Detector | Fires when |
|---|---|
| `SHARP_MOVE` | A single day's move is statistically extreme (z-score vs recent days) |
| `ROUND_TRIP` | The "gold" pattern: down hard one day, back up a similar amount the next |
| `HIGH_VOL` | Recent realized vol spikes above its longer-run baseline |
| `FLAT` | Realized vol collapses — an unusually quiet / compressed stretch |

Both **flat** and **high-volatility** regimes raise triggers, as requested.

## Social cards (graphs with posts)

Every trigger also renders a branded **market card** — the price action with the
trigger region highlighted plus a client-PnL stat strip — in WhiteBeard's
`abby-prod-v2` dark/cyan style. It's stored as SVG on the trigger and served two ways:

- `GET /api/triggers/:id/chart.svg` — vector, used in the dashboard
- `GET /api/triggers/:id/chart.png` — 1200×675 raster (via `@resvg/resvg-js`), the
  image asset to attach when posting to X / Instagram / LinkedIn

Generation lives in `src/lib/renderChart.ts` (pure string, no browser). When
`AUTO_POST` is wired, the posting adapters in `src/lib/poster.ts` should attach the
`chart.png` as the post media.

## UI

The dashboard mirrors `abby-prod-v2`'s design language: dark mode, cyan primary
(`#00CEFF`), Plus Jakarta Sans + IBM Plex Mono, 16px cards with the signature
inset-highlight shadow, a fixed 300px sidebar and a sticky blur header.

## Architecture

```
abby-prod-v2 Postgres  ──read-only──►  detection engine  ──►  app SQLite (triggers, posts)
 (CandleStick, Analytic)                 (src/lib/*)                    │
                                                                        ▼
                                              Next.js dashboard + API (src/app/*)
```

- `src/lib/abby.ts` — read-only `pg` queries (asset discovery, daily-bar aggregation, client PnL/exposure).
- `src/lib/detectors.ts` — the four pure detectors + tunable thresholds.
- `src/lib/runDetection.ts` — orchestrator: evaluate automations → dedupe → fetch client context → generate posts → persist.
- `src/lib/generatePost.ts` — OpenAI (gpt-4.1) post composer, per platform, with offline template fallback.
- `src/lib/poster.ts` — publishing adapters, **stubbed** behind `AUTO_POST` (draft + approve in v1).
- `src/app/*` — dashboard (Overview, Triggers, Draft posts, Automations) + API routes.

## Setup

```bash
cp .env.example .env        # set ABBY_DATABASE_URL (read-only), OPENAI_API_KEY
npm install
npm run db:generate         # prisma client
npm run db:push             # create the SQLite app DB
npm run seed                # create automations for every discovered asset × detector
npm run detect              # run one detection cycle now
npm run dev                 # dashboard at http://localhost:3007
```

Run detection on a schedule (default every 30 min, override `DETECT_CRON`):

```bash
npm run scheduler
```

## Posting modes

v1 ships **draft + approve**: posts are generated and shown in the dashboard;
approving marks them approved (not published). To go live, implement the adapters
in `src/lib/poster.ts` and set `AUTO_POST=true` with the platform credentials in `.env`.

## Notes

- The service **never writes** to `abby-prod-v2`; all app state lives in local SQLite.
- No secrets are logged. Social/LLM credentials come from env only.
