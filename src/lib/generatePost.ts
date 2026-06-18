import OpenAI from "openai";
import type { DetectionResult, ClientContext, Platform } from "./types";
import { PLATFORMS } from "./types";
import { signedUsd, usd, pct } from "./format";

// Reuses the whitebeard-replier approach: OpenAI chat completion (gpt-4.1 by
// default). If no OPENAI_API_KEY is present we fall back to a deterministic
// template so the engine still produces drafts offline.

const MODEL = process.env.POST_MODEL || "gpt-4.1";

interface PlatformSpec {
  name: string;
  guidance: string;
  maxChars: number;
}

const SPECS: Record<Platform, PlatformSpec> = {
  x: {
    name: "X (Twitter)",
    guidance:
      "Under 280 characters. Punchy, one clear insight. 1-2 relevant hashtags max. No links. No emojis spam (at most one).",
    maxChars: 280,
  },
  instagram: {
    name: "Instagram",
    guidance:
      "A caption of 2-4 short lines plus 4-6 hashtags on the last line. Conversational, visual, confident. Can use a couple of tasteful emojis.",
    maxChars: 600,
  },
  linkedin: {
    name: "LinkedIn",
    guidance:
      "Professional, 3-5 short paragraphs. Lead with the market event, then how WhiteBeard's clients navigated it, then a forward-looking note. No hashtag spam (2-3 at the end).",
    maxChars: 1100,
  },
};

function clientNarrative(ctx: ClientContext): string {
  const direction = ctx.pnl1d >= 0 ? "held up" : "took some heat";
  return [
    `As of ${new Date(ctx.asOf).toUTCString()}, across ${ctx.companies} client books:`,
    `1-day client PnL: ${signedUsd(ctx.pnl1d)} (1w ${signedUsd(ctx.pnl1w)}, 1m ${signedUsd(ctx.pnl1m)}).`,
    `${ctx.companiesInProfit1d} books in profit vs ${ctx.companiesInLoss1d} down on the day; best ${signedUsd(ctx.bestPnl1d)}, worst ${signedUsd(ctx.worstPnl1d)}.`,
    `Net open exposure ~${usd(ctx.nopNow)}. Aggregate book exposure to ${ctx.assetExposureCurrency}: ${usd(ctx.assetExposureUsd)}.`,
    `Overall the book ${direction} through this move.`,
  ].join(" ");
}

function fallbackPost(det: DetectionResult, ctx: ClientContext, platform: Platform): string {
  const lead = det.headline;
  const pnl = ctx.pnl1d >= 0 ? `up ${signedUsd(ctx.pnl1d)}` : `down ${signedUsd(Math.abs(ctx.pnl1d))}`;
  if (platform === "x") {
    return `📊 ${lead}. Across WhiteBeard client books, 1-day PnL is ${pnl} — ${ctx.companiesInProfit1d}/${ctx.companies} books green through it. #Forex #Trading`;
  }
  if (platform === "instagram") {
    return `${lead}\n\nHow did our clients do? 1-day PnL ${pnl} across ${ctx.companies} books, ${ctx.companiesInProfit1d} in the green.\n\nSteady hands through the move. 📈\n\n#Forex #Trading #Markets #WhiteBeard #RiskManagement`;
  }
  return `${lead}\n\nWhen markets move like this, what matters is how positioned books respond. Across ${ctx.companies} WhiteBeard client books, 1-day PnL came in ${pnl}, with ${ctx.companiesInProfit1d} books in profit and ${ctx.companiesInLoss1d} down on the day.\n\nNet open exposure sits near ${usd(ctx.nopNow)}, with ${usd(ctx.assetExposureUsd)} of aggregate exposure to ${ctx.assetExposureCurrency}.\n\nDisciplined risk through both spikes and quiet stretches is the whole game.\n\n#Forex #RiskManagement`;
}

async function generateOne(
  client: OpenAI,
  det: DetectionResult,
  ctx: ClientContext,
  platform: Platform
): Promise<string> {
  const spec = SPECS[platform];
  const system = [
    "You are the social media voice of WhiteBeard, an institutional FX trading and risk-management firm.",
    "You write posts about how WhiteBeard's clients are performing through notable market conditions.",
    "Be specific and credible using the supplied numbers. Never invent figures. Never give financial advice or guarantees.",
    "No em dashes. Avoid generic AI filler. Sound like a sharp markets desk, not a brochure.",
    `Write for ${spec.name}. ${spec.guidance}`,
  ].join(" ");

  const user = [
    `MARKET EVENT (${det.detector}): ${det.headline}`,
    `Detector metrics: ${JSON.stringify(det.metrics)}`,
    ``,
    `CLIENT PERFORMANCE CONTEXT:`,
    clientNarrative(ctx),
    ``,
    `Write a single ${spec.name} post. Output only the post text, nothing else.`,
  ].join("\n");

  const resp = await client.chat.completions.create({
    model: MODEL,
    max_completion_tokens: 700,
    temperature: 0.8,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  let text = resp.choices?.[0]?.message?.content?.trim() || "";
  text = text.replace(/\s*—\s*/g, ", "); // normalize em dashes like the replier does
  if (text.length > spec.maxChars) text = text.slice(0, spec.maxChars).trim();
  return text || fallbackPost(det, ctx, platform);
}

export interface GeneratedDraft {
  platform: Platform;
  body: string;
  source: "openai" | "fallback";
}

/** Generate one draft per platform for a fired trigger. */
export async function generatePosts(
  det: DetectionResult,
  ctx: ClientContext
): Promise<GeneratedDraft[]> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return PLATFORMS.map((platform) => ({
      platform,
      body: fallbackPost(det, ctx, platform),
      source: "fallback" as const,
    }));
  }

  const client = new OpenAI({ apiKey: key });
  const drafts: GeneratedDraft[] = [];
  for (const platform of PLATFORMS) {
    try {
      const body = await generateOne(client, det, ctx, platform);
      drafts.push({ platform, body, source: "openai" });
    } catch (err) {
      console.warn(`[generatePosts] ${platform} generation failed, using fallback:`, (err as Error).message);
      drafts.push({ platform, body: fallbackPost(det, ctx, platform), source: "fallback" });
    }
  }
  return drafts;
}
