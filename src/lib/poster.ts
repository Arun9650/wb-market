import type { Platform } from "./types";

// Posting adapters. In v1 (AUTO_POST=false) publishing is GATED: approving a
// draft only marks it approved. Each adapter here is a stub that documents the
// integration point. Flip AUTO_POST=true and implement the marked sections once
// platform API access is provisioned.

export interface PostOutcome {
  ok: boolean;
  posted: boolean;
  platform: Platform;
  externalId?: string;
  message: string;
}

export function autoPostEnabled(): boolean {
  return String(process.env.AUTO_POST).toLowerCase() === "true";
}

async function postToX(body: string): Promise<PostOutcome> {
  // TODO(auto-post): POST to X API v2 /2/tweets using OAuth 1.0a user context
  // (X_API_KEY / X_API_SECRET / X_ACCESS_TOKEN / X_ACCESS_SECRET).
  void body;
  throw new Error("X posting not implemented (AUTO_POST stub)");
}

async function postToInstagram(body: string): Promise<PostOutcome> {
  // TODO(auto-post): Instagram Graph API — create media container then publish
  // (INSTAGRAM_ACCESS_TOKEN / INSTAGRAM_BUSINESS_ID). Requires an image asset.
  void body;
  throw new Error("Instagram posting not implemented (AUTO_POST stub)");
}

async function postToLinkedIn(body: string): Promise<PostOutcome> {
  // TODO(auto-post): LinkedIn UGC Posts API (LINKEDIN_ACCESS_TOKEN / LINKEDIN_ORG_URN).
  void body;
  throw new Error("LinkedIn posting not implemented (AUTO_POST stub)");
}

const ADAPTERS: Record<Platform, (body: string) => Promise<PostOutcome>> = {
  x: postToX,
  instagram: postToInstagram,
  linkedin: postToLinkedIn,
};

/**
 * Publish an approved draft. When AUTO_POST is off this is a no-op that returns
 * posted=false (the dashboard shows it as "approved, awaiting publish").
 */
export async function publish(platform: Platform, body: string): Promise<PostOutcome> {
  if (!autoPostEnabled()) {
    return {
      ok: true,
      posted: false,
      platform,
      message: "AUTO_POST disabled — approved as draft, not published.",
    };
  }
  try {
    return await ADAPTERS[platform](body);
  } catch (err) {
    return { ok: false, posted: false, platform, message: (err as Error).message };
  }
}
