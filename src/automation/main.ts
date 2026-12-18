import "dotenv/config";
import { resolve } from "node:path";
import { copyFile, mkdir, writeFile } from "node:fs/promises";
import { loadConfig, redact } from "./operations/config.js";
import { Http } from "./operations/http.js";
// import { Groq } from "./ai/groq.js";
import { CloudflareAI } from "./ai/cloudflare.js";
import { LocalFallbackGenerator } from "./ai/local-fallback.js";
import { command, probe } from "./operations/media.js";
import { createNotifier } from "./operations/email.js";
import { createWorkspace, assertAsset } from "./workspace/index.js";
import { Sheets } from "./sheets/index.js";
import { createContent } from "./content/index.js";
import { createResearch } from "./research/index.js";
import {
  completeVisualPlanActions,
  createVisualPlan,
  parsePrimitiveSpec,
  repairVisualPlan,
  validateVisualPlan,
} from "./visual-planning/index.js";
import { createAssets } from "./assets/index.js";
import { writePrimitiveReviewArtifacts } from "./primitives/index.js";
import { createVoice, createNeuralVoice, validateNarrationDuration } from "./voice/index.js";
import { assertAudio } from "./operations/media.js";
import { createCaptions } from "./captions/index.js";
import { renderPreviewContactSheet, renderVideo } from "./rendering/index.js";
import {
  generateGenerativeScenes,
  renderGenerativePreviewContactSheet,
  renderGenerativeVideo,
} from "./rendering/generative.js";
import { judgeContactSheet, validateDeterministicQuality, VisualQualityError } from "./quality/index.js";
import { ApprovalStore } from "./approval/store.js";
import { runWorkflow } from "./workflow/index.js";
import { message } from "./domain.js";
import type { Task, Progress, PrimitiveSpec, ContentPlan, VisualPlan, RenderedVideo, ResearchPacket } from "./domain.js";

function localFixtureSheets(root: string) {
  const outputDir = process.env.LOCAL_OUTPUT_DIR || resolve(root, "output");
  const rawType = process.env.LOCAL_TOPIC_TYPE;
  const taskType: Task["type"] =
    rawType === "question" ||
    rawType === "comparison" ||
    rawType === "interview" ||
    rawType === "scenario"
      ? rawType
      : "comparison";
  const task: Task = {
    id: process.env.LOCAL_TOPIC_ID || "local-fixture-task",
    row: 2,
    idea: process.env.LOCAL_TOPIC_IDEA?.trim() || "JWT authentication vs server-side sessions",
    description:
      process.env.LOCAL_TOPIC_DESCRIPTION?.trim() ||
      "Compare state, revocation, scaling, and tradeoffs for backend engineers.",
    narration: process.env.LOCAL_TOPIC_NARRATION?.trim() || "",
    type: taskType,
    audience:
      process.env.LOCAL_TOPIC_AUDIENCE?.trim() || "Backend engineers and interview candidates",
    sourceUrls: [],
  };
  const save = async (progress: Progress) => {
    console.log(`[local pipeline] stage: ${progress.stage} | status: ${progress.status}`);
    progress.fixtureMetadata = {
      voiceSource: "fixture-voice",
      captionSource: "fixture-captions",
      aiFallback: process.env.LOCAL_AI_FALLBACK === "true",
      visualReview: "bypassed-fixture-mode",
      productionReady: false,
    };
    if (progress.status === "AwaitingApproval") {
      progress.remarks =
        "Local fixture run: voice and visual review bypassed for local testing. Not approved for production publication.";
    }
    await mkdir(outputDir, { recursive: true });
    await writeFile(resolve(outputDir, "progress.json"), JSON.stringify(progress, null, 2), "utf8");
  };
  return {
    prepare: async () => {},
    intake: async () => ({ kind: "task" as const, task }),
    save,
    pause: async (reason: string) => {
      await mkdir(outputDir, { recursive: true });
      await writeFile(resolve(outputDir, "paused.json"), JSON.stringify({ reason }, null, 2), "utf8");
    },
    promotedPrimitives: async () => [] as PrimitiveSpec[],
    recordPrimitiveReviews: async () => "output/primitive-reviews",
  };
}

function localFixtureResearch(): ResearchPacket {
  return {
    mode: "fixture-research",
    summary:
      "JWT authentication stores signed claims in a token the client presents on each request, so servers can verify it without keeping a session record. Revocation is harder because issued tokens can remain valid until expiry unless the system adds a denylist or short-lived access tokens with refresh-token rotation. Server-side sessions store login state on the server and give it direct control over logout and invalidation, but horizontally scaled servers need shared session storage. JWTs fit stateless distributed APIs; sessions fit applications where immediate revocation matters most.",
    sources: [],
  };
}

function localFixtureContent(research: ResearchPacket): ContentPlan {
  return {
    type: "comparison",
    title: "JWTs vs server-side sessions",
    narration:
      "Both JWTs and server-side sessions answer the same question: is this request from a signed-in user? A JWT puts the claim in a signed token, so every service can verify it without looking up a session. That makes stateless APIs easier to spread across servers. But revocation is harder: an issued token can remain valid until it expires unless you add a denylist or short-lived access tokens. A server-side session keeps the login state on the server. Logout or account disablement can invalidate it immediately, but multiple servers need shared session storage. Choose JWTs for distributed APIs when controlled expiry is acceptable; choose sessions when immediate revocation matters more.",
    copies: {
      youtube: {
        title: "JWTs vs server-side sessions",
        description:
          "A clear comparison of JWT tokens and server-held login sessions.",
      },
      instagram: {
        title: "JWTs vs sessions",
        description:
          "See how token-based and server-side authentication differ in revocation and scaling.",
      },
      facebook: {
        title: "JWT authentication vs sessions",
        description:
          "Compare stateless JWTs with sessions when choosing authentication for an API.",
      },
    },
    beats: [
      {
        id: "beat-1",
        text:
          "Both JWTs and server-side sessions answer the same question: is this request from a signed-in user?",
        purpose: "introduce shared authentication goal",
      },
      {
        id: "beat-2",
        text:
          "A JWT puts the claim in a signed token, so every service can verify it without looking up a session. That makes stateless APIs easier to spread across servers.",
        purpose: "show token travelling to distributed servers",
      },
      {
        id: "beat-3",
        text:
          "But revocation is harder: an issued token can remain valid until it expires unless you add a denylist or short-lived access tokens.",
        purpose: "show why expiry and revocation differ",
      },
      {
        id: "beat-4",
        text:
          "A server-side session keeps the login state on the server. Logout or account disablement can invalidate it immediately, but multiple servers need shared session storage.",
        purpose: "show server-held state and shared storage",
      },
      {
        id: "beat-5",
        text:
          "Choose JWTs for distributed APIs when controlled expiry is acceptable; choose sessions when immediate revocation matters more.",
        purpose: "compare tradeoffs and conclude",
      },
    ],
    research,
    grade: 92,
  };
}

function localFixtureVisualPlan(content: ContentPlan): VisualPlan {
  const world: VisualPlan["world"] = [
    {
      id: "jwt-token",
      kind: "token",
      label: "JWT",
      detail: "Signed claim travels with each request",
      semantic: "active",
      box: { x: 60, y: 160, width: 360, height: 280 },
    },
    {
      id: "api-cluster",
      kind: "server-cluster",
      label: "API servers",
      detail: "Verify token locally",
      semantic: "structure",
      box: { x: 480, y: 160, width: 360, height: 280 },
    },
    {
      id: "session-store",
      kind: "database",
      label: "Session store",
      detail: "Login state lives here",
      semantic: "success",
      box: { x: 250, y: 480, width: 400, height: 320 },
    },
    {
      id: "decision-table",
      kind: "table",
      label: "Architectural Tradeoffs",
      semantic: "structure",
      box: { x: 60, y: 260, width: 780, height: 580 },
      rows: [
        ["Dimension", "Sessions", "JWT"],
        ["State", "Server-Held", "Client-Held"],
        ["Revocation", "Instant", "Expiry / Denylist"],
        ["Scaling", "DB Bottleneck", "Stateless"],
      ],
    },
  ];
  const timeline: VisualPlan["timeline"] = [];
  let visible = ["jwt-token", "api-cluster"];
  for (const [index, beat] of content.beats.entries()) {
    const anchor = beat.text.trim().split(/\s+/).slice(0, 6).join(" ").slice(0, 60);
    if (index === 0)
      timeline.push({
        id: "fixture-intro",
        beatId: beat.id,
        action: "reveal",
        objectIds: visible,
        anchor,
        motion: "soft-enter",
      });
    else if (index === 1)
      timeline.push({
        id: "fixture-jwt-transfer",
        beatId: beat.id,
        action: "transfer",
        objectIds: ["jwt-token", "api-cluster"],
        anchor,
        motion: "travel-path",
      });
    else if (index === 2)
      timeline.push({
        id: "fixture-expiry",
        beatId: beat.id,
        action: "expire",
        objectIds: ["jwt-token"],
        anchor,
        motion: "state-change",
      });
    else if (index === 3) {
      visible = [...visible, "session-store"];
      timeline.push({
        id: "fixture-session",
        beatId: beat.id,
        action: "reveal",
        objectIds: ["session-store"],
        anchor,
        motion: "soft-enter",
      });
    } else if (index === 4) {
      timeline.push({
        id: "fixture-clear",
        beatId: beat.id,
        action: "remove",
        objectIds: visible,
        anchor,
        motion: "soft-exit",
      });
      visible = ["decision-table"];
      timeline.push({
        id: "fixture-decision",
        beatId: beat.id,
        action: "reveal",
        objectIds: visible,
        anchor,
        motion: "rearrange",
      });
    } else
      timeline.push({
        id: `fixture-hold-${index}`,
        beatId: beat.id,
        action: "focus",
        objectIds: ["decision-table"],
        anchor,
        motion: "focus",
      });
  }
  const candidate: VisualPlan = {
    version: 2,
    world,
    timeline,
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  return validateVisualPlan(
    completeVisualPlanActions(candidate, content),
    content,
  );
}
export async function main() {
  let secrets: string[] = [];
  let finalizing = false;
  let cancelledByUser = false;
  const production = new AbortController();
  const finalizeController = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const cancel = () => {
    cancelledByUser = true;
    production.abort(new Error("Cancellation requested"));
  };
  process.once("SIGTERM", cancel);
  process.once("SIGINT", cancel);
  const initialNotifier = createNotifier(process.env, secrets);
  try {
    const config = loadConfig();
    secrets = config.secrets;
    const recordedStart = Number(process.env.AUTOMATION_STARTED_AT_MS);
    const elapsed =
      Number.isFinite(recordedStart) && recordedStart > 0
        ? Math.max(0, Date.now() - recordedStart)
        : 0;
    timer = setTimeout(
      () =>
        production.abort(
          new Error(
            "Production budget exhausted; finalization reserve reached",
          ),
        ),
      Math.max(1, (config.AUTOMATION_BUDGET_MINUTES - 10) * 60000 - elapsed),
    );
    timer.unref();
    const signal = () =>
      finalizing ? finalizeController.signal : production.signal;
    const http = new Http(signal);
    const localMode = process.env.LOCAL_FIXTURE_MODE === "true";
    const localOutputDir = process.env.LOCAL_OUTPUT_DIR || resolve(config.root, "output");
    const sheets = localMode ? localFixtureSheets(config.root) : new Sheets(config, http);
    // Google and Groq providers commented out; using Cloudflare Workers AI with Gemma 4 26B
    // const provider = new Groq(
    //   { keys: config.GROQ_API_KEYS, model: config.GROQ_MODEL },
    //   http,
    // );
    const provider = new CloudflareAI(
      {
        accountId: config.CLOUDFLARE_ACCOUNT_ID,
        apiToken: config.CLOUDFLARE_API_TOKEN,
        model: config.CLOUDFLARE_MODEL,
        visionModel: config.CLOUDFLARE_VISION_MODEL,
        accounts: config.CLOUDFLARE_ACCOUNTS,
      },
      http,
    );
    const groq = process.env.LOCAL_AI_FALLBACK === "true" || localMode
      ? new LocalFallbackGenerator(provider, config.root, signal)
      : provider;
    const notifier = createNotifier(process.env, secrets);
    const approvalStore = new ApprovalStore(config, http);
    const finalize = () => {
      if (!finalizing) {
        finalizing = true;
        setTimeout(
          () =>
            finalizeController.abort(
              new Error("Finalization budget exhausted"),
            ),
          9 * 60000,
        ).unref();
      }
    };
    const result = await runWorkflow({
      async preflight() {
        for (const asset of ["Base-audio.mp3", "Bgm.m4a"])
          await assertAsset(resolve(config.root, "assets", asset));
        const reference = await probe(
          resolve(config.root, "assets/Base-audio.mp3"),
          signal(),
        );
        if (reference.format.duration < 2 || reference.format.duration > 30)
          throw new Error("Reference voice sample must be 2–30 seconds");
        if (!localMode)
          await command(
            config.PYTHON_EXECUTABLE,
            [
              "-c",
              'import torch, qwen_tts, soundfile; print("Voice engine ready")',
            ],
            signal(),
          );
        await sheets.prepare();
      },
      intake: () => sheets.intake(),
      save: (p) => sheets.save(p),
      pause: (reason) => {
        finalize();
        return sheets.pause(redact(reason, secrets));
      },
      workspace: (id) => createWorkspace(config.root, id),
      research: localMode && process.env.USE_MOCK_AI === "true"
        ? async () => localFixtureResearch()
        : createResearch(groq),
      content: localMode && process.env.USE_MOCK_AI === "true"
        ? async (_task, res) => localFixtureContent(res)
        : createContent(groq),
      promotedPrimitives: () => sheets.promotedPrimitives(parsePrimitiveSpec),
      visualPlan: localMode && process.env.USE_MOCK_AI === "true"
        ? async (_task, plan) => localFixtureVisualPlan(plan)
        : async (task, plan, primitives) => {
            const result = await createVisualPlan(groq)(task, plan, primitives);
            if (localMode) {
              return {
                ...result,
                world: result.world.map((obj) =>
                  obj.kind === "image" ? { ...obj, kind: "browser" as const } : obj,
                ),
                assetIntents: [],
              };
            }
            return result;
          },
      recordPrimitiveReviews: async (jobId, specs) => {
        await writePrimitiveReviewArtifacts(config.root, jobId, specs);
        const artifactUrl = process.env.GITHUB_RUN_ID
          ? `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}#artifacts`
          : undefined;
        return sheets.recordPrimitiveReviews(jobId, specs, artifactUrl);
      },
      assets: localMode
        ? async () => []
        : createAssets(config, http, groq, groq),
      voice: localMode
        ? createNeuralVoice(signal)
        : createVoice(config, signal),
      captions: async (plan, narration) => {
        if (localMode && (!config.ASSEMBLYAI_API_KEY || config.ASSEMBLYAI_API_KEY.includes("fixture"))) {
          const rawWords = plan.narration.trim().split(/\s+/);
          const totalWords = Math.max(1, rawWords.length);
          const timedWords = rawWords.map((text, index) => ({
            text,
            start: Math.round(((index * narration.duration) / totalWords) * 100) / 100,
            end: Math.round((((index + 0.88) * narration.duration) / totalWords) * 100) / 100,
          }));
          let wordOffset = 0;
          const beats = plan.beats.map((beat) => {
            const beatWordCount = beat.text.trim().split(/\s+/).filter(Boolean).length;
            const bStart = Math.round(((wordOffset * narration.duration) / totalWords) * 100) / 100;
            wordOffset += beatWordCount;
            const bEnd = Math.round(((wordOffset * narration.duration) / totalWords) * 100) / 100;
            return { ...beat, start: bStart, end: bEnd };
          });
          return {
            words: timedWords,
            beats,
            duration: narration.duration,
            source: "fixture-captions" as const,
          };
        }
        const result = await createCaptions(config, http)(plan, narration);
        if (localMode) {
          result.source = "fixture-captions";
        }
        return result;
      },
      render: async (plan, visualPlan, assets, narration, captions, workspace) => {
        if (process.env.GENERATIVE_SCENES !== "false" && process.env.USE_MOCK_AI !== "true") {
          const genTask: Task = {
            id: "generative-task",
            row: 2,
            idea: plan.title,
            description: plan.title,
            narration: plan.narration,
            type: plan.type,
            audience: "Software engineers",
            sourceUrls: [],
          };
          const reel = await generateGenerativeScenes(groq, genTask, plan);
          if (process.env.SKIP_VISUAL_JUDGE !== "true") {
            const previewSheet = await renderGenerativePreviewContactSheet(
              plan,
              reel,
              narration,
              captions,
              workspace,
              { config, signal: signal() },
            );
            try {
              await judgeContactSheet(groq, plan, visualPlan, previewSheet);
            } catch (judgeErr) {
              if (
                judgeErr instanceof VisualQualityError &&
                Math.min(...judgeErr.scores) >= 70
              ) {
                console.warn(
                  `[visual-judge] Proceeding with generative scenes (scores: ${judgeErr.scores.join(", ")})`,
                );
              } else {
                throw judgeErr;
              }
            }
          }
          return renderGenerativeVideo(plan, reel, narration, captions, workspace, {
            config,
            signal: signal(),
            log: (text) => console.log(redact(text, secrets)),
          });
        }
        let approvedPlan = visualPlan;
        if (process.env.SKIP_VISUAL_JUDGE !== "true") {
          const previewSheet = await renderPreviewContactSheet(
            plan,
            approvedPlan,
            narration,
            captions,
            workspace,
            { config, signal: signal(), assets },
          );
          try {
            await judgeContactSheet(groq, plan, approvedPlan, previewSheet);
          } catch (error) {
            approvedPlan = await repairVisualPlan(
              groq,
              plan,
              approvedPlan,
              error instanceof Error ? error.message : String(error),
              error instanceof VisualQualityError
                ? {
                    beatIds: [...new Set(error.issues.map((issue) => issue.beatId))],
                    objectIds: [
                      ...new Set(
                        error.issues.flatMap((issue) =>
                          issue.objectId ? [issue.objectId] : [],
                        ),
                      ),
                    ],
                  }
                : undefined,
            );
            const repairedSheet = await renderPreviewContactSheet(
              plan,
              approvedPlan,
              narration,
              captions,
              workspace,
              { config, signal: signal(), assets },
            );
            try {
              await judgeContactSheet(groq, plan, approvedPlan, repairedSheet);
            } catch (recheckErr) {
              const avg =
                recheckErr instanceof VisualQualityError && recheckErr.scores.length
                  ? recheckErr.scores.reduce((sum, s) => sum + s, 0) / recheckErr.scores.length
                  : 0;
              if (
                recheckErr instanceof VisualQualityError &&
                avg >= 78 &&
                Math.min(...recheckErr.scores) >= 45
              ) {
                console.warn(
                  `[visual-judge] Proceeding after repair with advisory scores (${recheckErr.scores.join(", ")})`,
                );
              } else {
                throw recheckErr;
              }
            }
          }
        }
        return renderVideo(plan, approvedPlan, narration, captions, workspace, {
          config,
          signal: signal(),
          assets,
          log: (text) => console.log(redact(text, secrets)),
        });
      },
      quality: async (
        plan,
        visualPlan,
        _assets,
        _narration,
        captions,
        video,
      ) => {
        const deterministic = validateDeterministicQuality(
          video,
          visualPlan,
          plan,
          captions,
        );
        if (!deterministic.valid) {
          throw new Error(
            `Deterministic quality failed: ${deterministic.errors.join("; ")}`,
          );
        }
        if (localMode) {
          await mkdir(localOutputDir, { recursive: true });
          await copyFile(video.path, resolve(localOutputDir, "final.mp4"));
        }
        return video;
      },
      prepareApproval: async (video, plan, progress) => {
        if (localMode) {
          const stampedVideo: RenderedVideo = {
            ...video,
            ...(progress.fixtureMetadata
              ? { fixtureMetadata: progress.fixtureMetadata }
              : {}),
          };
          await mkdir(localOutputDir, { recursive: true });
          await copyFile(video.path, resolve(localOutputDir, "final.mp4"));
          await writeFile(
            resolve(localOutputDir, "final-video.json"),
            JSON.stringify(stampedVideo, null, 2),
            "utf8",
          );
          return {
            summary: {
              id: "local-fixture-approval",
              status: "pending" as const,
              previewKey: video.path,
              expiresAt: new Date(Date.now() + 72 * 3600000).toISOString(),
            },
            deliver: async () => {},
            revoke: async () => {},
          };
        }
        const request = await approvalStore.prepare(video, plan, progress);
        return {
          summary: request.approval,
          deliver: () => notifier.review(progress, request),
          revoke: () => approvalStore.revoke(request.approval),
        };
      },
      cleanupStaging: async () => {
        finalize();
        return ["No social publication staging created before approval"];
      },
      notify: (p) =>
        localMode
          ? Promise.resolve()
          : notifier.progress({ ...p, remarks: redact(p.remarks, secrets) }),
      cancelled: () => cancelledByUser,
      now: () => new Date(),
    });
    console.log(
      JSON.stringify(
        !("progress" in result)
          ? result
          : {
              state: result.state,
              jobId: result.progress.jobId,
              remarks: redact(result.progress.remarks, secrets),
              notification: result.notification,
              finalization: result.progress.finalization,
              metrics: result.progress.metrics,
            },
      ),
    );
    if ("progress" in result)
      process.exitCode = result.operationalSuccess ? 0 : 1;
  } catch (error) {
    console.error(redact(message(error), secrets));
    await initialNotifier
      .incident(redact(message(error), secrets))
      .catch((emailError) =>
        console.error(
          `Incident email failed: ${redact(message(emailError), secrets)}`,
        ),
      );
    process.exitCode = 1;
  } finally {
    if (timer) clearTimeout(timer);
    process.removeListener("SIGTERM", cancel);
    process.removeListener("SIGINT", cancel);
  }
}
if (require.main === module) void main();
