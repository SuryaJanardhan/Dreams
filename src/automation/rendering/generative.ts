import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import type { StructuredGenerator } from "../ai/index.js";
import type {
  CaptionTrack,
  ContentPlan,
  Narration,
  RenderedVideo,
  Task,
  VisualThemePreset,
  Workspace,
} from "../domain.js";
import type { Config } from "../operations/config.js";
import { DOT_ENGINE_BROWSER_SCRIPT, DOT_ICONS } from "./dot-engine.js";
import { captionPhrases, type CaptionPhrase } from "./caption-layout.js";
import { launchBrowser, mixAudioAndVerify } from "./index.js";
import {
  MICRO_SCENE_MODES,
  SURFACE_BROWSER_SCRIPT,
  microSceneInputSchema,
  resolveMicroTimeline,
  type MicroSceneSpec,
  type ResolvedMicroScene,
} from "./surfaces.js";

export interface GenerativeBeatScene {
  beatId: string;
  html: string;
  animateJs: string;
}

export interface GenerativeReelPlan {
  scenes: GenerativeBeatScene[];
  microScenes?: MicroSceneSpec[];
}

const FORBIDDEN_PATTERNS = [
  /<script\b/i,
  /\bon[a-z]+\s*=/i,
  /\bfetch\s*\(/i,
  /\bXMLHttpRequest\b/i,
  /\beval\s*\(/i,
  /\bFunction\s*\(/i,
  /\bhttps?:\/\//i,
  /\bdocument\.cookie\b/i,
  /\bwindow\.open\b/i,
  /\brequestAnimationFrame\b/i,
];

export function validateGenerativeScenes(
  reel: GenerativeReelPlan,
  content: ContentPlan,
): GenerativeReelPlan {
  const byBeat = new Map(reel.scenes.map((s) => [s.beatId, s]));
  for (const beat of content.beats) {
    if (!byBeat.has(beat.id)) {
      throw new Error(`Generative scenes missing beat ${beat.id}`);
    }
  }
  for (const scene of reel.scenes) {
    for (const pattern of FORBIDDEN_PATTERNS) {
      if (pattern.test(scene.html) || pattern.test(scene.animateJs)) {
        throw new Error(`Forbidden construct in scene ${scene.beatId}`);
      }
    }
    if (scene.animateJs.trim()) {
      try {
        new Function("p", "t", "el", scene.animateJs);
      } catch (err) {
        throw new Error(
          `Invalid animateJs in ${scene.beatId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }
  return reel;
}

const directorPlanSchema = z.object({
  microScenes: z.array(microSceneInputSchema).min(4).max(16),
});

export async function generateGenerativeScenes(
  groq: StructuredGenerator,
  task: Task,
  content: ContentPlan,
): Promise<GenerativeReelPlan> {
  const iconNames = Object.keys(DOT_ICONS).join(", ");
  const prompt = `Act as a creative visual director designing a crisp light-paper technical explainer vertical reel (#f7f7f4 background, #151515 dark ink outlines, software-blue #2878d0 and signal-yellow #e7c536 accents).
Break the narration into 9 to 12 tight, dynamic micro-scenes aligned directly to spoken words.
Visual & continuity rules:
1. Show what the narrator is explaining VISUALLY (diagrams, real code/payloads, live counters, diffs), not by repeating words.
2. When consecutive sentences explain the SAME connected flow or mechanism (e.g. next 2 sentences), keep the related visual mode/context so the viewer follows one continuous idea; only switch modes when the concept itself shifts.
3. Balance the mix by beat: use "live_editor", "document_find", or "data_plot" for concrete code/data/metrics, and "flow_pipeline", "split_compare", or "interactive_panel" for system architecture and tradeoffs. Use "dot_morph" sparingly (at most 2 times). Omit unused fields and NEVER use emojis.

Topic: ${JSON.stringify(task.idea)}
Beats: ${JSON.stringify(content.beats)}

Return JSON:
{
  "microScenes": [
    {
      "beatId": "matching beat id",
      "anchorText": "exact 2-4 spoken words from narration",
      "kicker": "1-3 word lowercase overline",
      "title": "Crisp 2-4 word title",
      "mode": "one of: ${MICRO_SCENE_MODES.join(" | ")}",
      "callout": "optional 3-5 word punchline"
    }
  ]
}

Mode Payloads:
1. "flow_pipeline": 3-step animated system/process diagram -> flowNodes (3 items: { label, sub, icon: from [${iconNames}], status }), flowPacket (short pill label)
2. "split_compare": side-by-side comparison table -> splitLeftTitle, splitRightTitle, splitRows (3-4 items: { label, left, right, winner: "left"|"right"|"tie" })
3. "dot_morph": set dotKind ("grid" | "text" | "icons")
   - grid: gridRows (14), gridCols (24), gridHighlight (int), dotStat ("42%"), gridLabel ("...")
   - text: dotText (1-9 chars like "10,000", "ZERO DB")
   - icons: dotIcons (2-3 items: { name: from [${iconNames}], label: "short label", highlight: bool }), dotFlow ("horizontal" | "vertical")
4. "document_find": docUrl, docTitle, docLines (4-5 lines), findTerms ([{ term, hitCount }])
5. "live_editor": filename, codeLines (2-4 typed lines), statusText
6. "interactive_panel": panelTitle, panelRows ([{ label, sub, status, highlight }]), clickRowIndex, afterStatus, buttonText, afterButtonText, showEqBars, eqTitle
7. "data_plot": plotKind ("bars" | "line"), plotTitle, bars ([{label, value, max, tag, highlight}]) OR linePoints ([{xLabel, value, milestone}])
8. "source_quote": quoteAuthor, quoteRole, quoteDate, quoteText, highlightPhrase`;

  const raw = await groq.generate(prompt, directorPlanSchema, {
    maxCompletionTokens: 8192,
  });

  const placeholderScenes: GenerativeBeatScene[] = content.beats.map((beat) => ({
    beatId: beat.id,
    html: `<div data-beat="${beat.id}">${beat.purpose}</div>`,
    animateJs: "",
  }));

  return {
    scenes: placeholderScenes,
    microScenes: raw.microScenes,
  };
}

const reelCss = `
@font-face{font-family:InterUI;font-weight:400;src:url(data:font/otf;base64,__INTER_REG__)}
@font-face{font-family:InterUI;font-weight:600;src:url(data:font/otf;base64,__INTER_SEMI__)}
@font-face{font-family:InterUI;font-weight:700;src:url(data:font/otf;base64,__INTER_BOLD__)}
@font-face{font-family:InterUI;font-weight:800;src:url(data:font/otf;base64,__INTER_EXBOLD__)}
@font-face{font-family:MonoUI;font-weight:400;src:url(data:font/ttf;base64,__MONO_REG__)}
@font-face{font-family:MonoUI;font-weight:700;src:url(data:font/ttf;base64,__MONO_BOLD__)}
*{box-sizing:border-box}
html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0a0a0c;color:#f4f4f5;font-family:InterUI,sans-serif}
#progress-track{position:absolute;left:0;top:0;width:1080px;height:4px;background:#18181b;z-index:20}
#progress-fill{height:100%;width:0%;background:#2b7fff}
#top-header{position:absolute;left:90px;top:280px;width:900px;text-align:center;display:flex;flex-direction:column;gap:12px;z-index:10}
#kicker-text{font-family:MonoUI,monospace;font-size:24px;font-weight:400;color:#71717a;letter-spacing:0.6px;min-height:30px}
#title-text{font-size:52px;font-weight:600;line-height:1.15;color:#f4f4f5;letter-spacing:-0.02em;margin:0}
#main-stage{position:absolute;left:80px;top:425px;width:920px;height:750px;display:flex;flex-direction:column;align-items:center;justify-content:center}
#dot-canvas{position:absolute;left:0;top:60px;width:920px;height:580px;z-index:1;transition:none}
#dot-stat{position:absolute;left:0;top:675px;width:920px;text-align:center;font-size:52px;font-weight:700;color:#f4f4f5;letter-spacing:-0.02em;z-index:3}
#ui-layer{position:relative;width:900px;z-index:2;display:flex;align-items:center;justify-content:center}
.ui-card{width:100%;background:#121215;border:1.5px solid #26262b;border-radius:18px;overflow:hidden}
.win-top{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:18px 24px;background:#18181c;border-bottom:1px solid #26262b}
.dots{display:flex;gap:8px}.dots i{width:12px;height:12px;border-radius:50%;background:#3f3f46;display:block}
.url-bar{flex:1;background:#0a0a0c;border:1px solid #26262b;border-radius:8px;padding:8px 14px;font-family:MonoUI,monospace;font-size:21px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.find-pill{display:flex;align-items:center;gap:10px;background:#0a0a0c;border:1.5px solid #2b7fff;border-radius:8px;padding:6px 14px;font-family:MonoUI,monospace;font-size:21px;color:#f4f4f5}
.find-cnt{color:#71717a;font-size:18px}
.doc-sheet{padding:26px 28px;display:flex;flex-direction:column;gap:14px}
.doc-h{font-size:29px;font-weight:700;color:#f4f4f5;padding-bottom:8px;border-bottom:1px solid #26262b}
.doc-p{margin:0;padding:10px 14px;border-radius:10px;font-size:24px;line-height:1.45;color:#a1a1aa}
.tab-pill{background:#0a0a0c;border:1px solid #26262b;padding:8px 16px;border-radius:8px;font-family:MonoUI,monospace;font-size:21px;color:#e4e4e7}
.win-ctrl{font-family:MonoUI,monospace;font-size:20px;color:#71717a;letter-spacing:3px}
.editor-body{padding:28px;min-height:280px;display:flex;flex-direction:column;gap:16px;font-family:MonoUI,monospace;font-size:32px;line-height:1.5;color:#f4f4f5}
.ed-line{display:flex;align-items:center;min-height:42px}
.ed-caret{width:3px;height:34px;background:#2b7fff;margin-left:3px;display:inline-block}
.editor-foot{padding:14px 24px;border-top:1px solid #26262b;font-family:MonoUI,monospace;font-size:20px;color:#71717a}
.panel-wrap{position:relative;width:100%;display:flex;flex-direction:column;gap:18px}
.sys-panel{padding:22px;display:flex;flex-direction:column;gap:12px}
.panel-head{font-size:24px;font-weight:600;color:#a1a1aa;padding:4px 8px 10px;border-bottom:1px solid #26262b}
.panel-row{display:flex;align-items:center;justify-content:space-between;padding:18px 20px;border-radius:12px;border:1.5px solid #26262b;background:#0e0e11}
.row-lbl{font-size:27px;font-weight:600;color:#f4f4f5}
.row-sub{font-size:21px;color:#71717a;margin-top:4px;font-family:MonoUI,monospace}
.row-st{font-family:MonoUI,monospace;font-size:22px;font-weight:700;color:#a1a1aa}
.panel-actions{padding-top:10px;display:flex;justify-content:flex-end}
.ui-btn{background:#2b7fff;color:#ffffff;border:none;border-radius:10px;padding:14px 32px;font-size:25px;font-weight:600;font-family:InterUI,sans-serif}
.eq-card{background:#121215;border:1.5px solid #26262b;border-radius:16px;padding:22px 26px;display:flex;flex-direction:column;gap:16px}
.eq-bars{height:64px;display:flex;align-items:flex-end;gap:10px}
.eq-bar{flex:1;background:#52525b;border-radius:4px;height:22px}
.eq-label{display:flex;align-items:center;gap:12px;font-size:23px;color:#e4e4e7;font-weight:600}
.eq-dot{width:12px;height:12px;border-radius:50%;background:#ef4444;display:inline-block}
.ui-cursor{position:absolute;left:0;top:0;width:34px;height:34px;z-index:10;pointer-events:none}
.plot-card{padding:28px 30px;display:flex;flex-direction:column;gap:22px}
.plot-head{font-size:28px;font-weight:700;color:#f4f4f5}
.plot-svg{width:100%;height:auto;overflow:visible}
.bar-row{display:flex;flex-direction:column;gap:10px}
.bar-top{display:flex;justify-content:space-between;font-size:25px;font-weight:600;color:#e4e4e7}
.bar-val{font-family:MonoUI,monospace;color:#a1a1aa}
.bar-track{width:100%;height:34px;background:#0a0a0c;border:1px solid #26262b;border-radius:8px;overflow:hidden}
.bar-fill{height:100%;width:0%;background:#52525b;border-radius:8px}
.bar-fill.blue{background:#2b7fff}
.quote-card{padding:34px 36px;display:flex;flex-direction:column;gap:24px}
.q-author{font-size:32px;font-weight:700;color:#f4f4f5}
.q-role{font-size:22px;color:#71717a;margin-top:6px;font-family:MonoUI,monospace}
.q-body{font-size:34px;line-height:1.45;font-weight:600;color:#e4e4e7}
.flow-card{padding:24px 26px}
.flow-svg{width:100%;height:auto;overflow:visible}
.split-card{padding:18px 22px;display:flex;flex-direction:column;gap:10px}
.split-head,.split-row{display:grid;grid-template-columns:1fr 1.15fr 1.15fr;gap:12px;align-items:center}
.split-head{padding:10px 14px;font-family:MonoUI,monospace;font-size:21px;font-weight:700;color:#71717a;border-bottom:1px solid #26262b}
.sh-l{color:#f4f4f5;text-align:center}.sh-r{color:#2b7fff;text-align:center}
.split-row{padding:14px;border-radius:12px;background:#0e0e11;border:1px solid #26262b}
.sr-m{font-size:23px;font-weight:600;color:#a1a1aa}
.sr-cell{text-align:center;font-family:MonoUI,monospace;font-size:22px;font-weight:600;color:#d4d4d8;padding:10px 12px;border-radius:8px;background:#121215;border:1px solid #26262b}
.sr-cell.win{color:#34d399;background:rgba(52,211,153,0.12);border-color:#34d399}
.ed-ln{color:#52525b;font-size:22px;width:44px;flex-shrink:0;user-select:none}
#callout-text{position:absolute;left:90px;top:1270px;width:900px;text-align:center;font-family:MonoUI,monospace;font-size:28px;font-weight:700;color:#2b7fff}
#captions{position:absolute;left:90px;top:1430px;width:900px;display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:6px 10px;font-size:43px;line-height:1.3;font-weight:700;color:#cbd5e1;text-align:center;z-index:12;padding:10px 18px}
#captions span{padding:4px 8px;border-radius:10px;background:transparent;border:none;color:#cbd5e1}
#captions span.active{color:#ffffff;background:#2b7fff;padding:4px 12px;font-weight:800}
#watermark{position:absolute;left:90px;top:1615px;width:900px;text-align:center;font-family:MonoUI,monospace;font-size:21px;color:#3f3f46;letter-spacing:0.4px}
`;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeFallbackMicroScenes(
  reel: GenerativeReelPlan,
  content: ContentPlan,
): MicroSceneSpec[] {
  if (reel.microScenes?.length) return reel.microScenes;
  return content.beats.map((beat, i) => ({
    beatId: beat.id,
    anchorText: beat.text.split(/\s+/).slice(0, 3).join(" "),
    kicker: `part ${i + 1}`,
    title: beat.purpose.split(/\s+/).slice(0, 4).join(" "),
    mode: i === 0 ? "dot_morph" : i % 2 === 1 ? "interactive_panel" : "data_plot",
    dotKind: "icons",
    dotIcons: [{ name: "server", highlight: true }],
    dotFlow: "horizontal",
    plotKind: "bars",
  }));
}

async function setupReelPage(
  page: Awaited<ReturnType<Awaited<ReturnType<typeof launchBrowser>>["newPage"]>>,
  config: Pick<Config, "root">,
  resolvedScenes: ResolvedMicroScene[],
  captions: CaptionTrack,
  duration: number,
) {
  const [
    gsapSource,
    interReg,
    interSemi,
    interBold,
    interExBold,
    monoReg,
    monoBold,
  ] = await Promise.all([
    readFile(resolve(config.root, "node_modules/gsap/dist/gsap.min.js"), "utf8"),
    readFile(resolve(config.root, "fonts/Inter-Regular.otf")),
    readFile(resolve(config.root, "fonts/Inter-SemiBold.otf")),
    readFile(resolve(config.root, "fonts/Inter-Bold.otf")),
    readFile(resolve(config.root, "fonts/Inter-ExtraBold.otf")),
    readFile(resolve(config.root, "fonts/RobotoMono-Regular.ttf")),
    readFile(resolve(config.root, "fonts/RobotoMono-Bold.ttf")),
  ]);

  const styledCss = reelCss
    .replace("__INTER_REG__", interReg.toString("base64"))
    .replace("__INTER_SEMI__", interSemi.toString("base64"))
    .replace("__INTER_BOLD__", interBold.toString("base64"))
    .replace("__INTER_EXBOLD__", interExBold.toString("base64"))
    .replace("__MONO_REG__", monoReg.toString("base64"))
    .replace("__MONO_BOLD__", monoBold.toString("base64"));

  const watermark = escapeHtml(process.env.HANDLE_WATERMARK || "@thesuryaexe");
  const showCaptions = process.env.SHOW_CAPTIONS !== "false";

  await page.setContent(
    `<style>${styledCss}</style>
    <div id="progress-track"><div id="progress-fill"></div></div>
    <div id="top-header"><div id="kicker-text"></div><h1 id="title-text"></h1></div>
    <div id="main-stage">
      <canvas id="dot-canvas" width="920" height="580"></canvas>
      <div id="ui-layer"></div>
      <div id="dot-stat"></div>
    </div>
    <div id="callout-text"></div>
    <div id="watermark">${watermark}</div>
    <div id="captions"></div>`,
  );

  await page.addScriptTag({ content: gsapSource });
  await page.addScriptTag({ content: DOT_ENGINE_BROWSER_SCRIPT });
  await page.addScriptTag({ content: SURFACE_BROWSER_SCRIPT });

  const phrases = captionPhrases(captions.words);
  await page.evaluate(
    ({ scenes, words, showCaps, phraseChunks, totalDur }) => {
      window.__duration = totalDur;
      window.__SurfaceRuntime.buildMasterTimeline(scenes, words, showCaps, phraseChunks);
    },
    {
      scenes: resolvedScenes,
      words: captions.words,
      showCaps: showCaptions,
      phraseChunks: phrases,
      totalDur: duration,
    },
  );
}

declare global {
  interface Window {
    __duration?: number;
    __gsapSeek?: (t: number) => void;
    __SurfaceRuntime: {
      buildMasterTimeline: (
        scenes: ResolvedMicroScene[],
        words: CaptionTrack["words"],
        showCaps: boolean,
        phrases?: CaptionPhrase[],
      ) => void;
    };
  }
}

async function seekReelFrame(
  page: Awaited<ReturnType<Awaited<ReturnType<typeof launchBrowser>>["newPage"]>>,
  time: number,
  duration: number,
) {
  await page.evaluate(
    ({ t, dur }) => {
      const pf = document.getElementById("progress-fill");
      if (pf && dur > 0) pf.style.width = `${Math.min(100, (t / dur) * 100)}%`;
      window.__gsapSeek?.(t);
    },
    { t: time, dur: duration },
  );
}

export async function verifyGenerativeMotionQuality(
  page: Awaited<ReturnType<Awaited<ReturnType<typeof launchBrowser>>["newPage"]>>,
  scenes: ResolvedMicroScene[],
  duration: number,
): Promise<void> {
  for (const sc of scenes) {
    const tEarly = Math.min(duration, sc.startTime + Math.min(0.25, (sc.endTime - sc.startTime) * 0.2));
    const tLate = Math.min(duration, sc.startTime + Math.max(0.45, (sc.endTime - sc.startTime) * 0.8));
    await seekReelFrame(page, tEarly, duration);
    const snapA = await page.evaluate(() => {
      const stage = document.getElementById("main-stage");
      const ui = document.getElementById("ui-layer");
      const cvs = document.getElementById("dot-canvas") as HTMLCanvasElement | null;
      let pixelHash = 0;
      if (cvs) {
        const data = cvs.getContext("2d")?.getImageData(200, 120, 520, 340).data;
        if (data) {
          for (let i = 3; i < data.length; i += 97) {
            pixelHash = (pixelHash * 31 + (data[i] ?? 0)) | 0;
          }
        }
      }
      return {
        overflowX: stage ? stage.scrollWidth - stage.clientWidth : 999,
        uiHtml: ui ? ui.innerHTML : "",
        title: document.getElementById("title-text")?.textContent ?? "",
        pixelHash,
      };
    });
    if (snapA.overflowX > 4) {
      throw new Error(`Micro-scene ${sc.id} overflows horizontally by ${snapA.overflowX}px`);
    }
    await seekReelFrame(page, tLate, duration);
    const snapB = await page.evaluate(() => {
      const ui = document.getElementById("ui-layer");
      const cvs = document.getElementById("dot-canvas") as HTMLCanvasElement | null;
      let pixelHash = 0;
      if (cvs) {
        const data = cvs.getContext("2d")?.getImageData(200, 120, 520, 340).data;
        if (data) {
          for (let i = 3; i < data.length; i += 97) {
            pixelHash = (pixelHash * 31 + (data[i] ?? 0)) | 0;
          }
        }
      }
      return {
        uiHtml: ui ? ui.innerHTML : "",
        pixelHash,
      };
    });
    if (snapA.pixelHash === snapB.pixelHash && snapA.uiHtml === snapB.uiHtml) {
      throw new Error(`Micro-scene ${sc.id} (${sc.mode}) had zero visual motion`);
    }
  }
}

export async function renderGenerativePreviewContactSheet(
  content: ContentPlan,
  reel: GenerativeReelPlan,
  narration: Narration,
  captions: CaptionTrack,
  workspace: Workspace,
  options: { config: Pick<Config, "root">; signal: AbortSignal; theme?: VisualThemePreset },
): Promise<string> {
  const { config, signal } = options;
  const { scenes } = resolveMicroTimeline(
    normalizeFallbackMicroScenes(reel, content),
    content,
    captions,
  );
  const browser = await launchBrowser();
  const abort = () => void browser.close().catch(() => {});
  signal.addEventListener("abort", abort, { once: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await setupReelPage(page, config, scenes, captions, narration.duration);
    const buffers: Buffer[] = [];
    for (let index = 0; index < 8; index++) {
      signal.throwIfAborted();
      const time = ((index + 0.5) / 8) * narration.duration;
      await seekReelFrame(page, time, narration.duration);
      const raw = await page.screenshot({ type: "jpeg", quality: 88 });
      buffers.push(await sharp(raw).resize(270, 480).jpeg().toBuffer());
    }
    const contactSheet = workspace.file("quality-contact-sheet.jpg");
    await sharp({
      create: { width: 1080, height: 960, channels: 3, background: "#0a0a0c" },
    })
      .composite(
        buffers.map((input, index) => ({
          input,
          left: (index % 4) * 270,
          top: Math.floor(index / 4) * 480,
        })),
      )
      .jpeg({ quality: 88 })
      .toFile(contactSheet);
    return contactSheet;
  } finally {
    signal.removeEventListener("abort", abort);
    await browser.close().catch(() => {});
  }
}

export async function renderGenerativeVideo(
  content: ContentPlan,
  reel: GenerativeReelPlan,
  narration: Narration,
  captions: CaptionTrack,
  workspace: Workspace,
  options: {
    config: Pick<Config, "root">;
    signal: AbortSignal;
    theme?: VisualThemePreset;
    log?: (msg: string) => void;
  },
): Promise<RenderedVideo> {
  const { config, signal } = options;
  const { scenes, cueEvents } = resolveMicroTimeline(
    normalizeFallbackMicroScenes(reel, content),
    content,
    captions,
  );

  const browser = await launchBrowser();
  const abort = () => void browser.close().catch(() => {});
  signal.addEventListener("abort", abort, { once: true });
  try {
    const context = await browser.newContext({ viewport: { width: 1080, height: 1920 } });
    await context.route("**/*", (route) => route.abort());
    const page = await context.newPage();
    await setupReelPage(page, config, scenes, captions, narration.duration);
    await verifyGenerativeMotionQuality(page, scenes, narration.duration);

    const silent = workspace.file("visuals.mp4");
    const output = workspace.file("final.mp4");
    const encoder = spawn(
      "ffmpeg",
      [
        "-y", "-f", "image2pipe", "-vcodec", "mjpeg", "-r", "60", "-i", "pipe:0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", silent,
      ],
      { stdio: ["pipe", "ignore", "pipe"] },
    );
    let stderr = "";
    encoder.stderr.on("data", (chunk: Buffer) => {
      stderr = `${stderr}${chunk.toString()}`.slice(-1200);
    });
    const completion = new Promise<void>((resolveRun, rejectRun) => {
      encoder.once("error", rejectRun);
      encoder.once("exit", (code) =>
        code === 0
          ? resolveRun()
          : rejectRun(new Error(`Encoder exited ${code}: ${stderr}`)),
      );
    });
    completion.catch(() => {});
    const stop = () => encoder.kill("SIGKILL");
    signal.addEventListener("abort", stop, { once: true });
    try {
      const frames = Math.ceil(narration.duration * 60);
      for (let index = 0; index < frames; index++) {
        signal.throwIfAborted();
        const time = index / 60;
        await seekReelFrame(page, time, narration.duration);
        const buffer = await page.screenshot({ type: "jpeg", quality: 92 });
        if (!encoder.stdin.write(buffer)) {
          await Promise.race([
            once(encoder.stdin, "drain"),
            completion.then(() => { throw new Error("Encoder ended early"); }),
          ]);
        }
        if (index % 600 === 0) options.log?.(`Rendered frame ${index}/${frames}`);
      }
      encoder.stdin.end();
      await completion;
    } catch (error) {
      encoder.kill("SIGKILL");
      await completion.catch(() => {});
      throw error;
    } finally {
      signal.removeEventListener("abort", stop);
    }

    return await mixAudioAndVerify(
      silent,
      output,
      narration,
      config,
      cueEvents,
      scenes.length,
      Math.max(1, scenes.length - 1),
      signal,
    );
  } finally {
    signal.removeEventListener("abort", abort);
    await browser.close().catch(() => {});
  }
}
