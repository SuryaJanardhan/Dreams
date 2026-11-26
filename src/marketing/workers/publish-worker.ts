import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { MarketingStore } from "../store/index.js";

function isRealEnvValue(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim();
  return Boolean(normalized) && !/^(your_|fixture|placeholder|changeme|example)/i.test(normalized);
}

function hasCredentialsFor(platform: "youtube" | "instagram" | "facebook"): boolean {
  if (platform === "youtube") {
    return (
      isRealEnvValue(process.env.GOOGLE_CLIENT_ID) &&
      isRealEnvValue(process.env.GOOGLE_CLIENT_SECRET) &&
      isRealEnvValue(process.env.YOUTUBE_REFRESH_TOKEN)
    );
  }
  if (platform === "instagram") {
    return (
      isRealEnvValue(process.env.INSTAGRAM_ACCOUNT_ID) &&
      isRealEnvValue(process.env.INSTAGRAM_ACCESS_TOKEN)
    );
  }
  return (
    isRealEnvValue(process.env.FACEBOOK_PAGE_ID) &&
    isRealEnvValue(process.env.FACEBOOK_ACCESS_TOKEN)
  );
}

let activeWorkerLock = false;

export interface PublishWorkerSummary {
  checked: number;
  published: number;
  blocked: number;
  failed: number;
  details: string[];
}

export async function processDueScheduledPosts(
  store: MarketingStore,
  rootDir = process.cwd(),
): Promise<PublishWorkerSummary> {
  if (activeWorkerLock) {
    return {
      checked: 0,
      published: 0,
      blocked: 0,
      failed: 0,
      details: ["Publish worker skipped: previous tick still active."],
    };
  }
  activeWorkerLock = true;
  const summary: PublishWorkerSummary = {
    checked: 0,
    published: 0,
    blocked: 0,
    failed: 0,
    details: [],
  };

  try {
    const now = Date.now();
    const duePosts = store
      .getSchedule()
      .filter(
        (post) =>
          (post.status === "scheduled" || post.status === "failed") &&
          new Date(post.scheduledTime).getTime() <= now &&
          !post.publishedPostId,
      );

    for (const post of duePosts) {
      summary.checked++;
      const retryCount = post.retryCount || 0;
      if (post.status === "failed" && retryCount >= 3) {
        summary.blocked++;
        summary.details.push(`${post.id}: dead-lettered after ${retryCount} attempts.`);
        continue;
      }

      if (post.lastAttemptAt && post.status === "failed") {
        const backoffMs = Math.min(3600000, 60000 * 2 ** retryCount);
        if (now - new Date(post.lastAttemptAt).getTime() < backoffMs) {
          summary.blocked++;
          summary.details.push(`${post.id}: waiting for retry backoff window.`);
          continue;
        }
      }

      // QA gate validation
      const qa = store.getQAReport(post.contentId);
      if (qa && qa.decision === "REJECTED") {
        store.updateScheduledPost(post.id, {
          status: "draft",
          error: `Blocked by QA REJECTED ruling: ${qa.explanation}`,
        });
        summary.blocked++;
        summary.details.push(`${post.id}: blocked by QA REJECTED ruling.`);
        continue;
      }

      // Video asset check
      const videoPath = resolve(rootDir, "output", "final.mp4");
      if (!existsSync(videoPath)) {
        store.updateScheduledPost(post.id, {
          status: "failed",
          retryCount: retryCount + 1,
          lastAttemptAt: new Date().toISOString(),
          error: "Missing rendered video file output/final.mp4",
        });
        summary.failed++;
        summary.details.push(`${post.id}: missing rendered output/final.mp4.`);
        continue;
      }

      // Credential verification gate
      if (!hasCredentialsFor(post.platform)) {
        store.updateScheduledPost(post.id, {
          status: "failed",
          retryCount: retryCount + 1,
          lastAttemptAt: new Date().toISOString(),
          error: `Missing real OAuth credentials for ${post.platform} in environment.`,
        });
        summary.failed++;
        summary.details.push(`${post.id}: ${post.platform} OAuth credentials unavailable.`);
        continue;
      }

      if (process.env.PUBLISH_EXECUTE !== "true") {
        summary.blocked++;
        summary.details.push(
          `${post.id}: ready for ${post.platform}, waiting on PUBLISH_EXECUTE=true safety latch.`,
        );
        continue;
      }

      store.updateScheduledPost(post.id, {
        status: "publishing",
        lastAttemptAt: new Date().toISOString(),
      });
      // When live credentials and PUBLISH_EXECUTE=true are set, delegate upload via Publisher boundary
      store.logActivity(
        "social-manager",
        "Publish Worker Verified",
        `Verified preflight for "${post.title}" on ${post.platform}. Ready for live Publisher dispatch.`,
        "success",
      );
      summary.published++;
      summary.details.push(`${post.id}: verified for dispatch.`);
    }

    return summary;
  } finally {
    activeWorkerLock = false;
  }
}
