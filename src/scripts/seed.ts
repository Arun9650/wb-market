import "dotenv/config";
import { appdb } from "../lib/appdb";
import { discoverAssets } from "../lib/abby";
import { DEFAULT_CONFIG } from "../lib/detectors";
import type { DetectorKind } from "../lib/types";

const DETECTORS: DetectorKind[] = ["SHARP_MOVE", "ROUND_TRIP", "HIGH_VOL", "FLAT"];

async function main() {
  const assets = await discoverAssets();
  console.log(`Discovered ${assets.length} assets:`, assets.map((a) => a.asset).join(", "));

  let created = 0;
  let updated = 0;
  for (const a of assets) {
    for (const detector of DETECTORS) {
      const config = JSON.stringify(DEFAULT_CONFIG[detector]);
      const existing = await appdb.automation.findUnique({
        where: { asset_detector: { asset: a.asset, detector } },
      });
      if (existing) {
        await appdb.automation.update({
          where: { id: existing.id },
          data: { base: a.base, quote: a.quote },
        });
        updated++;
      } else {
        await appdb.automation.create({
          data: {
            asset: a.asset,
            base: a.base,
            quote: a.quote,
            detector,
            enabled: true,
            config,
          },
        });
        created++;
      }
    }
  }

  console.log(`Seed complete: ${created} automations created, ${updated} kept.`);
  console.log(`Total automations: ${assets.length} assets × ${DETECTORS.length} detectors = ${assets.length * DETECTORS.length}`);
  await appdb.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
