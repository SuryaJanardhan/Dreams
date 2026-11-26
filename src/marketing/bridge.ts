import { spawn } from "node:child_process";
import { resolve } from "node:path";
import type { ContentIdea, CreativeDirection, MultiLengthScript } from "./types.js";
import type { MarketingStore } from "./store/index.js";

export interface PipelineTriggerResult {
    jobId: string;
    status: "started" | "failed";
    outputDir: string;
    message: string;
}

export class VideoPipelineBridge {
    constructor(
        private readonly rootDir = process.cwd(),
        private readonly store?: MarketingStore,
    ) { }

    async triggerVideoGeneration(
        idea: ContentIdea,
        script?: MultiLengthScript,
        creativeDirection?: CreativeDirection,
        theme?: "whiteboard-editorial" | "terminal-dark" | "split-comparison",
    ): Promise<PipelineTriggerResult> {
        const narrationText = script?.versions.sixtySeconds.text || idea.mainMessage;
        const mappedType =
            idea.format === "opinion" || idea.format === "myth-vs-fact" || idea.format === "qa"
                ? "question"
                : idea.format === "storytelling"
                    ? "scenario"
                    : idea.format === "mistakes-to-avoid"
                        ? "interview"
                        : "comparison";

        const job = this.store?.createJob("video-render", {
            ideaId: idea.id,
            title: idea.title,
            platform: idea.recommendedPlatform,
        }, "creative-director");

        const jobId = job?.id || `job-vid-${Date.now()}`;
        if (job) {
            this.store?.updateJob(job.id, {
                status: "running",
                logs: [`Starting Dreams rendering pipeline for "${idea.title}"`],
            });
            this.store?.logActivity(
                "creative-director",
                "Dispatched Video Pipeline",
                `Triggered local rendering for "${idea.title}" (${mappedType}).`,
                "in-progress",
            );
        }

        return new Promise((resolvePromise) => {
            const child = spawn(
                "node",
                ["--import", "tsx", "src/automation/main.ts"],
                {
                    cwd: this.rootDir,
                    env: {
                        ...process.env,
                        LOCAL_FIXTURE_MODE: "true",
                        LOCAL_TOPIC_ID: idea.id,
                        LOCAL_TOPIC_IDEA: idea.title,
                        LOCAL_TOPIC_DESCRIPTION: idea.mainMessage,
                        LOCAL_TOPIC_NARRATION: narrationText,
                        LOCAL_TOPIC_AUDIENCE: idea.targetAudience,
                        LOCAL_TOPIC_TYPE: mappedType,
                        ...(theme ? { LOCAL_VISUAL_THEME: theme } : {}),
                        ...(creativeDirection
                            ? { LOCAL_CREATIVE_DIRECTION: JSON.stringify(creativeDirection) }
                            : {}),
                    },
                    detached: true,
                    stdio: ["ignore", "pipe", "pipe"],
                },
            );

            let tail = "";
            child.stdout?.on("data", (chunk: Buffer) => {
                tail = (tail + chunk.toString()).slice(-1500);
            });
            child.stderr?.on("data", (chunk: Buffer) => {
                tail = (tail + chunk.toString()).slice(-1500);
            });

            child.on("close", (code) => {
                if (!this.store || !job) return;
                if (code === 0) {
                    this.store.updateJob(job.id, {
                        status: "completed",
                        output: { videoUrl: "/media/final.mp4", exitCode: code },
                        logs: [`Completed video rendering for "${idea.title}".`, tail.trim()].filter(Boolean),
                    });
                    this.store.logActivity(
                        "creative-director",
                        "Video Render Finished",
                        `Rendered output/final.mp4 for "${idea.title}".`,
                        "success",
                    );
                } else {
                    this.store.updateJob(job.id, {
                        status: "failed",
                        error: `Pipeline exited with code ${code}: ${tail.slice(-300)}`,
                        logs: [`Pipeline failed with code ${code}`, tail.trim()].filter(Boolean),
                    });
                    this.store.logActivity(
                        "creative-director",
                        "Video Render Failed",
                        `Pipeline exited with code ${code} for "${idea.title}".`,
                        "error",
                    );
                }
            });

            child.on("error", (err) => {
                if (!this.store || !job) return;
                this.store.updateJob(job.id, {
                    status: "failed",
                    error: err.message,
                });
            });

            child.unref();

            resolvePromise({
                jobId,
                status: "started",
                outputDir: resolve(this.rootDir, "output"),
                message: `Video generation launched for "${idea.title}". Tracking job ${jobId}.`,
            });
        });
    }
}
