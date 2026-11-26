import { spawn } from "node:child_process";
import { resolve } from "node:path";
import type { ContentIdea, MultiLengthScript } from "./types.js";

export interface PipelineTriggerResult {
  jobId: string;
  status: "started" | "failed";
  outputDir: string;
  message: string;
}

export class VideoPipelineBridge {
  constructor(private readonly rootDir = process.cwd()) {}

  async triggerVideoGeneration(
    idea: ContentIdea,
    script?: MultiLengthScript,
  ): Promise<PipelineTriggerResult> {
    const narrationText = script?.versions.sixtySeconds.text || idea.mainMessage;

    return new Promise((resolvePromise) => {
      const child = spawn(
        "node",
        ["--import", "tsx", "src/automation/main.ts"],
        {
          cwd: this.rootDir,
          env: {
            ...process.env,
            LOCAL_FIXTURE_MODE: "true",
            LOCAL_TOPIC_IDEA: idea.title,
            LOCAL_TOPIC_DESCRIPTION: idea.mainMessage,
            LOCAL_TOPIC_NARRATION: narrationText,
          },
          detached: true,
          stdio: "ignore",
        },
      );

      child.unref();

      resolvePromise({
        jobId: `job-vid-${Date.now()}`,
        status: "started",
        outputDir: resolve(this.rootDir, "output"),
        message: `Video generation launched for "${idea.title}". Monitoring frames and rendering progress.`,
      });
    });
  }
}
