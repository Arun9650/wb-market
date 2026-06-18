import "dotenv/config";
import { runDetectionCycle } from "../lib/runDetection";
import { appdb } from "../lib/appdb";

async function main() {
  console.log("Running detection cycle...");
  const summary = await runDetectionCycle();
  console.log("Done:", JSON.stringify(summary, null, 2));
  await appdb.$disconnect();
  if (!summary.ok) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
