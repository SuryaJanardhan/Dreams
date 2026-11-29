import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Publisher } from "../../automation/publishing/index.js";
import { Http } from "../../automation/operations/http.js";
import type { ContentPlan, Publication, RenderedVideo, Workspace } from "../../automation/domain.js";
import type { Config } from "../../automation/operations/config.js";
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
      isRealEnvValue(process.env.INSTAGRAM_ACCESS_TOKEN) &&
      isRealEnvValue(process.env.SUPABASE_URL) &&
      isRealEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
    );
  }
  return (
    isRealEnvValue(process.env.FACEBOOK_PAGE_ID) &&
    isRealEnvValue(process.env.FACEBOOK_ACCESS_TOKEN) &&
    isRealEnvValue(process.env.SUPABASE_URL) &&
    isRealEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

function buildPublisherConfig(rootDir: string): Config {
  return {
    root: rootDir,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET || "",
    YOUTUBE_REFRESH_TOKEN: process.env.YOUTUBE_REFRESH_TOKEN || "",
    INSTAGRAM_ACCOUNT_ID: process.env.INSTAGRAM_ACCOUNT_ID || "",
    INSTAGRAM_ACCESS_TOKEN: process.env.INSTAGRAM_ACCESS_TOKEN || "",
    FACEBOOK_PAGE_ID: process.env.FACEBOOK_PAGE_ID || "",
    FACEBOOK_ACCESS_TOKEN: process.env.FACEBOOK_ACCESS_TOKEN || "",
    GRAPH_API_VERSION: process.env.GRAPH_API_VERSION || "v21.0",
    SUPABASE_URL: process.env.SUPABASE_URL || "",
    SUPABASE_BUCKET: process.env.SUPABASE_BUCKET || "dreams-videos",
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  } as unknown as Config;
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

      if (!hasCredentialsFor(post.platform)) {
        store.updateScheduledPost(post.id, {
          status: "failed",
          retryCount: retryCount + 1,
          lastAttemptAt: new Date().toISOString(),
          error: `Missing real OAuth/staging credentials for ${post.platform} in environment.`,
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

      const controller = new AbortController();
      const publisher = new Publisher(buildPublisherConfig(rootDir), new Http(() => controller.signal));
      const workspace: Workspace = {
        path: resolve(rootDir, "output"),
        file: (name: string) => resolve(rootDir, "output", name),
        cleanup: async () => [],
      };
      const video: RenderedVideo = {
        path: videoPath,
        duration: 50,
        width: 1080,
        height: 1920,
        fps: 60,
        grade: 90,
      };
      const copy = { title: post.title, description: post.caption };
      const plan: ContentPlan = {
        type: "comparison",
        title: post.title,
        narration: post.caption,
        beats: [],
        copies: { youtube: copy, instagram: copy, facebook: copy },
        research: { mode: "fixture-research", summary: post.title, sources: [] },
        grade: 90,
      };

      try {
        const result: Publication = await publisher.publishSinglePlatform(
          post.platform,
          video,
          plan,
          workspace,
        );
        if (result.state === "Published") {
          store.updateScheduledPost(post.id, {
            status: "published",
            publishedPostId: result.id,
            publishedUrl: result.url,
          });
          store.logActivity(
            "social-manager",
            "Published Scheduled Post",
            `Published "${post.title}" to ${post.platform} (${result.url}).`,
            "success",
          );
          summary.published++;
          summary.details.push(`${post.id}: published ${result.url}`);
        } else {
          store.updateScheduledPost(post.id, {
            status: "failed",
            retryCount: retryCount + 1,
            error: result.detail,
          });
          summary.failed++;
          summary.details.push(`${post.id}: ${result.state} - ${result.detail}`);
        }
      } catch (pubErr) {
        const msg = pubErr instanceof Error ? pubErr.message : String(pubErr);
        store.updateScheduledPost(post.id, {
          status: "failed",
          retryCount: retryCount + 1,
          error: msg,
        });
        summary.failed++;
        summary.details.push(`${post.id}: failed - ${msg}`);
      }
    }

    return summary;
  } finally {
    activeWorkerLock = false;
  }
}
