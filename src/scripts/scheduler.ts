import "dotenv/config";
import cron from "node-cron";
import { runDetectionCycle } from "../lib/runDetection";

// Standalone scheduler. Runs a detection cycle on a cron schedule.
// Default: every 30 minutes. Override with DETECT_CRON.
const SCHEDULE = process.env.DETECT_CRON || "*/30 * * * *";

let running = false;
async function tick() {
  if (running) {
    console.log("[scheduler] previous cycle still running, skipping tick");
    return;
  }
  running = true;
  try {
    const summary = await runDetectionCycle();
    console.log(`[scheduler] ${new Date().toISOString()} ->`, JSON.stringify(summary));
  } catch (e) {
    console.error("[scheduler] cycle error:", e);
  } finally {
    running = false;
  }
}

console.log(`[scheduler] starting with schedule "${SCHEDULE}"`);
cron.schedule(SCHEDULE, tick);
// Run once on boot.
tick();
