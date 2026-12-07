import { z } from "zod";
import type { CaptionTrack, ContentPlan } from "../domain.js";
import { DOT_ICONS } from "./dot-engine.js";

export const MICRO_SCENE_MODES = [
  "dot_morph",
  "flow_pipeline",
  "split_compare",
  "document_find",
  "live_editor",
  "interactive_panel",
  "data_plot",
  "source_quote",
] as const;

export type MicroSceneMode = (typeof MICRO_SCENE_MODES)[number];

const MODE_ENUM = z
  .string()
  .optional()
  .transform((val): MicroSceneMode => {
    const clean = (val ?? "").toLowerCase().trim() as MicroSceneMode;
    return MICRO_SCENE_MODES.includes(clean) ? clean : "dot_morph";
  });

const DOT_KIND_ENUM = z
  .string()
  .optional()
  .transform((val): "text" | "grid" | "icons" | "swarm" => {
    const clean = (val ?? "").toLowerCase().trim();
    if (clean === "text" || clean === "grid" || clean === "icons" || clean === "swarm") {
      return clean;
    }
    return "icons";
  });

const DOT_FLOW_ENUM = z
  .string()
  .optional()
  .transform((val): "horizontal" | "vertical" =>
    val?.toLowerCase().trim() === "vertical" ? "vertical" : "horizontal",
  );

const PLOT_KIND_ENUM = z
  .string()
  .optional()
  .transform((val): "bars" | "line" =>
    val?.toLowerCase().trim() === "line" ? "line" : "bars",
  );

const boundedStr = (max: number) =>
  z
    .union([z.string(), z.number(), z.boolean()])
    .transform((v) => String(v).trim().slice(0, max));

const optBoundedStr = (max: number) => boundedStr(max).optional();

export const microSceneInputSchema = z.object({
  beatId: boundedStr(32).default("beat-1"),
  anchorText: boundedStr(80).default("start"),
  kicker: boundedStr(32).default("step"),
  title: boundedStr(56).default("Overview"),
  mode: MODE_ENUM,
  callout: optBoundedStr(64),

  // dot_morph
  dotKind: DOT_KIND_ENUM,
  dotText: optBoundedStr(24),
  dotStat: optBoundedStr(36),
  gridRows: z.number().min(4).max(26).optional(),
  gridCols: z.number().min(6).max(36).optional(),
  gridHighlight: z.number().min(0).max(936).optional(),
  gridLabel: optBoundedStr(40),
  dotIcons: z
    .array(
      z.object({
        name: boundedStr(24),
        label: optBoundedStr(24),
        highlight: z.boolean().optional(),
        pathD: optBoundedStr(240),
      }),
    )
    .optional(),
  dotFlow: DOT_FLOW_ENUM,

  // flow_pipeline
  flowNodes: z
    .array(
      z.object({
        label: boundedStr(26),
        sub: optBoundedStr(32),
        icon: optBoundedStr(24),
        status: optBoundedStr(18),
      }),
    )
    .optional(),
  flowPacket: optBoundedStr(18),

  // split_compare
  splitLeftTitle: optBoundedStr(26),
  splitRightTitle: optBoundedStr(26),
  splitRows: z
    .array(
      z.object({
        label: boundedStr(22),
        left: boundedStr(24),
        right: boundedStr(24),
        winner: z.enum(["left", "right", "tie"]).optional(),
      }),
    )
    .optional(),

  // document_find
  docUrl: optBoundedStr(56),
  docTitle: optBoundedStr(52),
  docLines: z.array(boundedStr(110)).optional(),
  findTerms: z
    .array(
      z.object({
        term: boundedStr(28),
        hitCount: optBoundedStr(12),
      }),
    )
    .optional(),

  // live_editor
  filename: optBoundedStr(40),
  codeLines: z.array(boundedStr(72)).optional(),
  statusText: optBoundedStr(48),

  // interactive_panel
  panelTitle: optBoundedStr(38),
  panelRows: z
    .array(
      z.object({
        label: boundedStr(32),
        sub: optBoundedStr(36),
        status: optBoundedStr(24),
        highlight: z.boolean().optional(),
      }),
    )
    .optional(),
  clickRowIndex: z.number().min(0).max(4).optional(),
  afterStatus: optBoundedStr(24),
  buttonText: optBoundedStr(24),
  afterButtonText: optBoundedStr(24),
  showEqBars: z.boolean().optional(),
  eqTitle: optBoundedStr(36),

  // data_plot
  plotKind: PLOT_KIND_ENUM,
  plotTitle: optBoundedStr(42),
  bars: z
    .array(
      z.object({
        label: boundedStr(24),
        value: z.number(),
        max: z.number().positive(),
        tag: optBoundedStr(18),
        highlight: z.boolean().optional(),
      }),
    )
    .optional(),
  linePoints: z
    .array(
      z.object({
        xLabel: boundedStr(16),
        value: z.number(),
        milestone: optBoundedStr(26),
      }),
    )
    .optional(),

  // source_quote
  quoteAuthor: optBoundedStr(36),
  quoteRole: optBoundedStr(44),
  quoteDate: optBoundedStr(24),
  quoteText: optBoundedStr(160),
  highlightPhrase: optBoundedStr(60),
});

export type MicroSceneSpec = z.infer<typeof microSceneInputSchema>;

export interface ResolvedMicroScene extends MicroSceneSpec {
  id: string;
  startTime: number;
  endTime: number;
  subCueTimes: number[];
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findAnchorTime(
  words: CaptionTrack["words"],
  anchorText: string,
  minSearchIdx: number,
): { time: number; nextIdx: number } | null {
  const tokens = anchorText
    .split(/\s+/)
    .map(normalizeToken)
    .filter((t) => t.length >= 2);
  if (!tokens.length || !words.length) return null;

  for (let i = Math.max(0, minSearchIdx); i < words.length; i++) {
    const w = normalizeToken(words[i]!.text);
    if (!w) continue;
    if (w === tokens[0] || (tokens[0]!.length >= 4 && w.includes(tokens[0]!))) {
      if (tokens.length === 1) {
        return { time: words[i]!.start, nextIdx: i + 1 };
      }
      let hits = 1;
      for (let j = 1; j < tokens.length && i + j < words.length; j++) {
        const wj = normalizeToken(words[i + j]!.text);
        if (wj && (wj === tokens[j] || wj.includes(tokens[j]!))) hits++;
      }
      if (hits >= Math.min(2, tokens.length)) {
        return { time: words[i]!.start, nextIdx: i + 1 };
      }
    }
  }
  return null;
}

export function resolveMicroTimeline(
  rawScenes: MicroSceneSpec[],
  content: ContentPlan,
  captions: CaptionTrack,
): {
  scenes: ResolvedMicroScene[];
  cueEvents: Array<{ at: number; action: string }>;
} {
  const totalDur = Math.max(4, captions.duration);
  const items = rawScenes.slice(0, 16);
  if (!items.length) {
    throw new Error("Micro-scene plan cannot be empty");
  }

  let cursorWordIdx = 0;
  let lastStart = 0;
  const starts: number[] = [];

  for (let idx = 0; idx < items.length; idx++) {
    const sc = items[idx]!;
    if (idx === 0) {
      starts.push(0);
      continue;
    }
    const minSlot = lastStart + 1.45;
    const maxSlot = totalDur - (items.length - idx) * 1.35;
    const match = findAnchorTime(captions.words, sc.anchorText, cursorWordIdx);
    let t = (idx / items.length) * totalDur;

    if (match) {
      const leadTime = Math.max(0, match.time - 0.14);
      if (leadTime >= minSlot && leadTime <= maxSlot + 1.5) {
        t = leadTime;
        cursorWordIdx = match.nextIdx;
      }
    } else {
      const beat = captions.beats.find((b) => b.id === sc.beatId);
      if (beat) {
        const candidate = Math.max(beat.start, Math.min(beat.end - 1.5, lastStart + 2.2));
        t = candidate;
      }
    }

    t = Math.max(minSlot, Math.min(Math.max(minSlot, maxSlot), t));
    starts.push(Number(t.toFixed(3)));
    lastStart = t;
  }

  const scenes: ResolvedMicroScene[] = items.map((sc, idx) => {
    const startTime = starts[idx] ?? 0;
    const endTime = idx < items.length - 1 ? (starts[idx + 1] ?? totalDur) : totalDur;
    const dur = Math.max(1.2, endTime - startTime);
    const subCueTimes: number[] = [];

    if (sc.mode === "document_find" && sc.findTerms?.length) {
      sc.findTerms.slice(0, 3).forEach((ft, k) => {
        const m = findAnchorTime(captions.words, ft.term, 0);
        const fallback = startTime + ((k + 0.5) / sc.findTerms!.length) * dur * 0.8;
        subCueTimes.push(
          m && m.time >= startTime && m.time <= endTime ? m.time : fallback,
        );
      });
    } else if (sc.mode === "source_quote" && sc.highlightPhrase) {
      const m = findAnchorTime(captions.words, sc.highlightPhrase, 0);
      subCueTimes.push(
        m && m.time >= startTime && m.time <= endTime
          ? m.time
          : startTime + dur * 0.45,
      );
    } else {
      subCueTimes.push(startTime + dur * (sc.mode === "interactive_panel" ? 0.45 : 0.38));
    }

    // Ensure beat metadata exists
    const knownBeat = content.beats.find((b) => b.id === sc.beatId);
    return {
      ...sc,
      beatId: knownBeat?.id ?? content.beats[0]?.id ?? "beat-1",
      id: `ms-${idx + 1}`,
      startTime,
      endTime,
      subCueTimes,
    };
  });

  // Derive deterministic sub-beat micro-SFX with >=1.6s spacing guard
  const cueEvents: Array<{ at: number; action: string }> = [];
  const maxCueAt = Math.max(0.1, totalDur - 0.25);
  const pushCue = (atRaw: number, action: string) => {
    const at = Number(Math.min(maxCueAt, Math.max(0.05, atRaw)).toFixed(2));
    const prev = cueEvents.at(-1);
    if (!prev || at - prev.at >= 1.6) {
      cueEvents.push({ at, action });
    }
  };
  for (let i = 0; i < scenes.length && cueEvents.length < 18; i++) {
    const s = scenes[i]!;
    if (i > 0) {
      const action =
        s.mode === "dot_morph"
          ? "transfer"
          : s.mode === "data_plot" && s.bars?.some((b) => !b.highlight && b.value > b.max * 0.8)
            ? "fail"
            : i === scenes.length - 1
              ? "succeed"
              : "reveal";
      pushCue(s.startTime, action);
    }
    if (
      cueEvents.length < 18 &&
      (s.mode === "interactive_panel" || s.mode === "document_find") &&
      s.subCueTimes[0]
    ) {
      pushCue(s.subCueTimes[0]!, "reveal");
    }
  }

  return { scenes, cueEvents };
}

export const SURFACE_BROWSER_SCRIPT = `
window.__SurfaceRuntime = (function() {
  const DOT_ICONS_MAP = ${JSON.stringify(DOT_ICONS)};

  function esc(v) {
    return String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function renderInteractiveUiHtml(s) {
    if (s.mode === "flow_pipeline") {
      const fNodes = (s.flowNodes && s.flowNodes.length >= 2 ? s.flowNodes : [
        { label: "Client", sub: "Request", icon: "laptop", status: "SEND" },
        { label: "Gateway", sub: "Verify", icon: "shield", status: "CHECK" },
        { label: "Store", sub: "Persist", icon: "db", status: "OK" }
      ]).slice(0, 3);
      const pts = fNodes.length === 2
        ? [{ x: 185, y: 120 }, { x: 635, y: 380 }]
        : [{ x: 155, y: 100 }, { x: 665, y: 260 }, { x: 155, y: 420 }];
      const pathD = fNodes.length === 2
        ? "M 185 120 C 410 120, 410 380, 635 380"
        : "M 155 100 C 155 190, 665 170, 665 260 C 665 350, 155 330, 155 420";
      const pktTxt = esc(s.flowPacket || "DATA");
      return '<div class="ui-card flow-card">' +
        '<svg class="flow-svg" viewBox="0 0 820 520">' +
        '<path d="' + pathD + '" fill="none" stroke="#26262b" stroke-width="8" stroke-linecap="round"/>' +
        '<path class="fp-path" d="' + pathD + '" fill="none" stroke="#2b7fff" stroke-width="4.5" stroke-linecap="round"/>' +
        fNodes.map((n, i) => {
          const pt = pts[i];
          const pathDIcon = DOT_ICONS_MAP[String(n.icon || "server").toLowerCase()] || DOT_ICONS_MAP.server;
          const cardX = pt.x < 400 ? pt.x + 84 : pt.x - 376;
          return '<g class="fp-node" data-fn="' + i + '" transform="translate(' + pt.x + ',' + pt.y + ')">' +
            '<circle r="50" fill="#121215" stroke="#26262b" stroke-width="2.5"/>' +
            '<g transform="translate(-22,-22) scale(1.85)" fill="none" stroke="#e4e4e7" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + pathDIcon + '"/></g>' +
            '</g>' +
            '<g class="fp-card" data-fc="' + i + '" transform="translate(' + cardX + ',' + (pt.y - 44) + ')">' +
            '<rect width="292" height="88" rx="14" fill="#0e0e11" stroke="#26262b" stroke-width="1.5"/>' +
            '<text x="18" y="36" fill="#f4f4f5" font-size="23" font-weight="700">' + esc(n.label) + '</text>' +
            '<text x="18" y="66" fill="#a1a1aa" font-family="MonoUI,monospace" font-size="18">' + esc(n.sub || "") + '</text>' +
            (n.status ? '<rect x="212" y="16" width="66" height="26" rx="6" fill="rgba(43,127,255,0.16)"/><text x="245" y="34" text-anchor="middle" fill="#2b7fff" font-family="MonoUI,monospace" font-size="14" font-weight="700">' + esc(n.status) + '</text>' : '') +
            '</g>';
        }).join("") +
        '<g class="fp-pkt" transform="translate(' + pts[0].x + ',' + pts[0].y + ')">' +
        '<circle r="10" fill="#2b7fff"/><rect x="-42" y="-34" width="84" height="24" rx="12" fill="#2b7fff"/>' +
        '<text y="-17" text-anchor="middle" fill="#ffffff" font-family="MonoUI,monospace" font-size="14" font-weight="700">' + pktTxt + '</text></g>' +
        '</svg></div>';
    }

    if (s.mode === "split_compare") {
      const lTitle = esc(s.splitLeftTitle || "Option A");
      const rTitle = esc(s.splitRightTitle || "Option B");
      const rows = (s.splitRows && s.splitRows.length ? s.splitRows : [
        { label: "State", left: "Server DB", right: "Stateless", winner: "right" },
        { label: "Scale", left: "Shared Cache", right: "Linear", winner: "right" },
        { label: "Revoke", left: "Instant", right: "Hard", winner: "left" }
      ]).slice(0, 4);
      return '<div class="ui-card split-card">' +
        '<div class="split-head"><span class="sh-m">METRIC</span><span class="sh-l">' + lTitle + '</span><span class="sh-r">' + rTitle + '</span></div>' +
        rows.map((r, idx) => '<div class="split-row" data-sr="' + idx + '">' +
          '<span class="sr-m">' + esc(r.label) + '</span>' +
          '<span class="sr-cell ' + (r.winner === "left" ? "win" : "") + '">' + esc(r.left) + '</span>' +
          '<span class="sr-cell ' + (r.winner === "right" ? "win" : "") + '">' + esc(r.right) + '</span>' +
          '</div>').join("") +
        '</div>';
    }

    if (s.mode === "document_find") {
      const url = esc(s.docUrl || "docs.system/spec");
      const title = esc(s.docTitle || s.title);
      const lines = (s.docLines && s.docLines.length ? s.docLines : [s.title, s.callout || "Verification record loaded."]).slice(0, 6);
      const firstTerm = esc(s.findTerms && s.findTerms[0] ? s.findTerms[0].term : "");
      return '<div class="ui-card chrome-win">' +
        '<div class="win-top"><div class="dots"><i></i><i></i><i></i></div><div class="url-bar">' + url + '</div><div class="find-pill"><span class="find-term">' + firstTerm + '</span><span class="find-cnt">1/3</span></div></div>' +
        '<div class="doc-sheet"><div class="doc-h">' + title + '</div>' +
        lines.map((ln, idx) => '<p class="doc-p" data-line="' + idx + '">' + esc(ln) + '</p>').join("") +
        '</div></div>';
    }

    if (s.mode === "live_editor") {
      const fn = esc(s.filename || "config.ts");
      const lines = (s.codeLines && s.codeLines.length ? s.codeLines : ["status: checking", "verified: true"]).slice(0, 5);
      return '<div class="ui-card editor-win">' +
        '<div class="win-top"><span class="tab-pill">' + fn + '</span><span class="win-ctrl">-  []  x</span></div>' +
        '<div class="editor-body">' +
        lines.map((ln, i) => '<div class="ed-line" data-ed="' + i + '"><span class="ed-ln">' + String(i + 1).padStart(2, "0") + '</span><span class="ed-txt" data-full="' + esc(ln) + '"></span><span class="ed-caret"></span></div>').join("") +
        '</div>' +
        '<div class="editor-foot">' + esc(s.statusText || "Ln 1, Col 1   UTF-8") + '</div>' +
        '</div>';
    }

    if (s.mode === "interactive_panel") {
      const rows = (s.panelRows && s.panelRows.length ? s.panelRows : [
        { label: "Primary Node", sub: "Checking...", status: "Active", highlight: true },
        { label: "Backup Edge", sub: "Standby", status: "Ready", highlight: false }
      ]).slice(0, 4);
      const eq = s.showEqBars ? '<div class="eq-card"><div class="eq-bars">' +
        Array.from({ length: 12 }, (_, idx) => '<span class="eq-bar" data-eq="' + idx + '"></span>').join("") +
        '</div><div class="eq-label"><span class="eq-dot"></span>' + esc(s.eqTitle || "Stream Active") + '</div></div>' : '';
      const btn = s.buttonText ? '<div class="panel-actions"><button class="ui-btn" data-after="' + esc(s.afterButtonText || "Done") + '">' + esc(s.buttonText) + '</button></div>' : '';
      return '<div class="panel-wrap"><div class="ui-card sys-panel">' +
        (s.panelTitle ? '<div class="panel-head">' + esc(s.panelTitle) + '</div>' : '') +
        rows.map((r, idx) => '<div class="panel-row" data-row="' + idx + '"><div class="row-main"><div class="row-lbl">' + esc(r.label) + '</div><div class="row-sub">' + esc(r.sub || "") + '</div></div><div class="row-st">' + esc(r.status || "") + '</div></div>').join("") +
        btn + '</div>' + eq + '<svg class="ui-cursor" viewBox="0 0 28 28"><path d="M4 3l17 9-7.5 2.5L11 22z" fill="#f4f4f5" stroke="#0a0a0c" stroke-width="2"/></svg></div>';
    }

    if (s.mode === "data_plot") {
      if (s.plotKind === "line" && s.linePoints && s.linePoints.length >= 2) {
        const pts = s.linePoints.slice(0, 5);
        const vals = pts.map((p) => Number(p.value) || 0);
        const minV = Math.min.apply(null, vals);
        const maxV = Math.max.apply(null, vals) || 1;
        const span = Math.max(1, maxV - minV);
        const coords = pts.map((p, i) => ({
          x: 75 + i * (670 / Math.max(1, pts.length - 1)),
          y: 265 - ((Number(p.value) - minV) / span) * 185,
          xLabel: p.xLabel,
          val: p.value,
          ms: p.milestone || ""
        }));
        const d = coords.map((c, i) => (i === 0 ? "M" : "L") + c.x.toFixed(1) + " " + c.y.toFixed(1)).join(" ");
        return '<div class="ui-card plot-card"><div class="plot-head">' + esc(s.plotTitle || s.title) + '</div>' +
          '<svg class="plot-svg" viewBox="0 0 820 340">' +
          '<line x1="55" y1="280" x2="775" y2="280" stroke="#26262b" stroke-width="2"/>' +
          '<path class="plot-line" d="' + d + '" fill="none" stroke="#2b7fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
          coords.map((c, i) => '<g class="plot-pt" data-pt="' + i + '" transform="translate(' + c.x.toFixed(1) + ',' + c.y.toFixed(1) + ')">' +
            '<circle r="8" fill="#2b7fff" stroke="#0a0a0c" stroke-width="3"/>' +
            '<text y="-20" text-anchor="middle" fill="#f4f4f5" font-size="22" font-weight="700">' + esc(String(c.val)) + '</text>' +
            (c.ms ? '<text y="32" text-anchor="middle" fill="#71717a" font-size="16">' + esc(c.ms) + '</text>' : '') +
            '<text y="' + (315 - c.y).toFixed(1) + '" text-anchor="middle" fill="#71717a" font-size="18">' + esc(c.xLabel) + '</text></g>').join("") +
          '</svg></div>';
      }
      const bars = (s.bars && s.bars.length ? s.bars : [
        { label: "Baseline", value: 35, max: 100, tag: "35%", highlight: false },
        { label: "Peak", value: 92, max: 100, tag: "92%", highlight: true }
      ]).slice(0, 4);
      return '<div class="ui-card plot-card"><div class="plot-head">' + esc(s.plotTitle || s.title) + '</div>' +
        bars.map((b, i) => {
          const pct = Math.max(6, Math.min(100, Math.round((b.value / Math.max(1, b.max)) * 100)));
          return '<div class="bar-row"><div class="bar-top"><span>' + esc(b.label) + '</span><span class="bar-val">' + esc(b.tag || String(b.value)) + '</span></div>' +
            '<div class="bar-track"><div class="bar-fill ' + (b.highlight ? 'blue' : '') + '" data-pct="' + pct + '" data-b="' + i + '"></div></div></div>';
        }).join("") + '</div>';
    }

    // source_quote: wrap words in span.q-word for live reading reveal
    const rawQ = String(s.quoteText || s.title || "");
    const hlLower = String(s.highlightPhrase || "").trim().toLowerCase();
    const hlTokens = hlLower ? hlLower.split(/\\s+/).map((w) => w.replace(/[^a-z0-9]/g, "")).filter(Boolean) : [];
    const tokens = rawQ.split(/\\s+/).filter(Boolean);
    const bodyHtml = tokens.map((tok, wi) => {
      const cleanT = tok.toLowerCase().replace(/[^a-z0-9]/g, "");
      const isHl = hlTokens.length > 0 && hlTokens.includes(cleanT);
      return '<span class="q-word' + (isHl ? ' q-hl' : '') + '" data-wi="' + wi + '">' + esc(tok) + '</span>';
    }).join(" ");
    return '<div class="ui-card quote-card">' +
      '<div class="q-meta"><div class="q-author">' + esc(s.quoteAuthor || "Official Report") + '</div>' +
      '<div class="q-role">' + esc(s.quoteRole || "") + (s.quoteDate ? "  ·  " + esc(s.quoteDate) : "") + '</div></div>' +
      '<div class="q-body">"' + bodyHtml + '"</div></div>';
  }

  function buildMasterTimeline(scenes, words, showCaptions, phrases) {
    const tl = window.gsap.timeline({ paused: true });
    const canvas = document.getElementById("dot-canvas");
    const uiLayer = document.getElementById("ui-layer");
    const kickerEl = document.getElementById("kicker-text");
    const titleEl = document.getElementById("title-text");
    const calloutEl = document.getElementById("callout-text");
    const statEl = document.getElementById("dot-stat");

    const swarmPts = window.__DotEngine.sampleSwarm();
    const shapeCache = scenes.map((s) => s.mode === "dot_morph" ? window.__DotEngine.buildShape(s) : swarmPts);
    const dotState = { activeIdx: 0, morphP: 1, showCanvas: true, tNow: 0 };

    // Build initial scene DOM states and timeline cues
    let activeUiId = "";

    const renderDynamicState = (time) => {
      dotState.tNow = time;
      let idx = 0;
      for (let i = 0; i < scenes.length; i++) {
        if (time >= scenes[i].startTime) idx = i;
      }
      const sc = scenes[idx];
      const prevIdx = Math.max(0, idx - 1);
      const isDot = sc.mode === "dot_morph";

      const elapsed = Math.max(0, time - sc.startTime);
      const enterP = idx === 0 ? 1 : Math.min(1, elapsed / 0.22);
      const enterEase = 1 - Math.pow(1 - enterP, 3);
      const headerEl = document.getElementById("top-header");
      if (headerEl) {
        headerEl.style.opacity = String(0.35 + 0.65 * enterEase);
        headerEl.style.transform = "translateY(" + ((1 - enterEase) * 8).toFixed(1) + "px)";
      }

      if (kickerEl) kickerEl.textContent = sc.kicker || "";
      if (titleEl) titleEl.textContent = sc.title || "";
      if (calloutEl) {
        calloutEl.textContent = sc.callout || "";
        calloutEl.style.opacity = sc.callout ? String(enterEase) : "0";
      }
      if (statEl) {
        statEl.textContent = isDot ? (sc.dotStat || sc.gridLabel || "") : "";
        statEl.style.opacity = isDot && (sc.dotStat || sc.gridLabel) ? String(enterEase) : "0";
      }

      if (isDot) {
        canvas.style.opacity = "1";
        uiLayer.style.opacity = "0";
        const fromPts = prevIdx !== idx ? shapeCache[prevIdx] : shapeCache[idx];
        const toPts = shapeCache[idx];
        const rawP = Math.max(0, Math.min(1, elapsed / 0.35));
        const localP = Math.max(0, Math.min(1, elapsed / Math.max(0.5, sc.endTime - sc.startTime)));
        window.__DotEngine.drawMorph(canvas, fromPts, toPts, idx === 0 ? 1 : rawP, time, true, sc, localP);
      } else {
        canvas.style.opacity = "0";
        uiLayer.style.opacity = String(0.25 + 0.75 * enterEase);
        uiLayer.style.transform = "translateY(" + ((1 - enterEase) * 14).toFixed(1) + "px)";
        window.__DotEngine.drawMorph(canvas, swarmPts, swarmPts, 1, time, false, null, 0);

        if (activeUiId !== sc.id) {
          uiLayer.innerHTML = renderInteractiveUiHtml(sc);
          activeUiId = sc.id;
        }
        const localDur = Math.max(0.5, sc.endTime - sc.startTime);
        const p = Math.max(0, Math.min(1, (time - sc.startTime) / localDur));

        if (sc.mode === "live_editor") {
          const lines = uiLayer.querySelectorAll(".ed-line");
          lines.forEach((line, li) => {
            const span = line.querySelector(".ed-txt");
            const caret = line.querySelector(".ed-caret");
            const full = span ? (span.getAttribute("data-full") || "") : "";
            const segStart = (li / Math.max(1, lines.length)) * 0.72;
            const segLen = Math.max(0.18, 0.72 / Math.max(1, lines.length));
            const lp = Math.max(0, Math.min(1, (p - segStart) / segLen));
            if (span) span.textContent = full.slice(0, Math.floor(full.length * lp));
            if (caret) caret.style.opacity = lp > 0 && lp < 1 ? "1" : "0";
          });
        } else if (sc.mode === "document_find") {
          const docLines = uiLayer.querySelectorAll(".doc-p");
          const terms = (sc.findTerms && sc.findTerms.length)
            ? sc.findTerms
            : [{ term: (sc.title || "match").split(" ")[0] || "match", hitCount: "1/1" }];
          const activeTermIdx = Math.min(terms.length - 1, Math.floor(p * terms.length));
          const findTermEl = uiLayer.querySelector(".find-term");
          const findCntEl = uiLayer.querySelector(".find-cnt");
          if (findTermEl && terms[activeTermIdx]) {
            const fullT = terms[activeTermIdx].term;
            const localTP = (p * terms.length) - activeTermIdx;
            findTermEl.textContent = fullT.slice(0, Math.max(1, Math.ceil(fullT.length * Math.min(1, localTP * 2.2))));
            if (findCntEl) findCntEl.textContent = terms[activeTermIdx].hitCount || ((activeTermIdx + 1) + "/" + terms.length);
          }
          docLines.forEach((dl, di) => {
            const isActive = di === (activeTermIdx % Math.max(1, docLines.length));
            dl.style.color = isActive ? "#f4f4f5" : "#a1a1aa";
            dl.style.background = isActive ? "rgba(43, 127, 255, 0.22)" : "transparent";
          });
        } else if (sc.mode === "interactive_panel") {
          const cursor = uiLayer.querySelector(".ui-cursor");
          const clickIdx = sc.clickRowIndex != null ? sc.clickRowIndex : 0;
          const targetRow = uiLayer.querySelector('.panel-row[data-row="' + clickIdx + '"]');
          const btn = uiLayer.querySelector(".ui-btn");
          const clicked = p > 0.45;
          if (cursor) {
            const moveP = Math.max(0, Math.min(1, p / 0.42));
            const easeM = 1 - Math.pow(1 - moveP, 3);
            const targetY = btn ? 280 : (76 + clickIdx * 78);
            const targetX = btn ? 260 : 540;
            const cx = 680 + (targetX - 680) * easeM;
            const cy = 360 + (targetY - 360) * easeM;
            const clickScale = p > 0.42 && p < 0.54 ? 0.82 : 1;
            cursor.style.transform = "translate(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px) scale(" + clickScale + ")";
          }
          if (targetRow) {
            targetRow.style.borderColor = clicked ? "#2b7fff" : "#26262b";
            const stEl = targetRow.querySelector(".row-st");
            if (stEl && clicked && sc.afterStatus) {
              stEl.textContent = sc.afterStatus;
              stEl.style.color = "#2b7fff";
            }
          }
          if (btn && clicked) {
            btn.textContent = btn.getAttribute("data-after") || btn.textContent;
            btn.style.background = "#27272a";
            btn.style.color = "#f4f4f5";
          }
          uiLayer.querySelectorAll(".eq-bar").forEach((bar, bi) => {
            const h = 14 + Math.abs(Math.sin(time * 7.5 + bi * 0.9)) * 42;
            bar.style.height = h.toFixed(1) + "px";
          });
        } else if (sc.mode === "data_plot") {
          const easeBar = 1 - Math.pow(1 - Math.min(1, p / 0.65), 3);
          uiLayer.querySelectorAll(".bar-fill").forEach((bf) => {
            const targetPct = Number(bf.getAttribute("data-pct") || "80");
            bf.style.width = (targetPct * easeBar).toFixed(1) + "%";
          });
          const pLine = uiLayer.querySelector(".plot-line");
          if (pLine && pLine.getTotalLength) {
            const len = pLine.getTotalLength();
            pLine.style.strokeDasharray = String(len);
            pLine.style.strokeDashoffset = String(len * (1 - easeBar));
          }
          uiLayer.querySelectorAll(".plot-pt").forEach((pt, pi) => {
            const showP = Math.max(0, Math.min(1, (p - pi * 0.14) / 0.16));
            pt.setAttribute("opacity", String(showP));
          });
        } else if (sc.mode === "flow_pipeline") {
          const fpPath = uiLayer.querySelector(".fp-path");
          const fpPkt = uiLayer.querySelector(".fp-pkt");
          if (fpPath && fpPath.getTotalLength) {
            const len = fpPath.getTotalLength();
            fpPath.style.strokeDasharray = String(len);
            const drawP = Math.min(1, p / 0.35);
            fpPath.style.strokeDashoffset = String(len * (1 - drawP));
            const travel = Math.max(0, Math.min(1, (p - 0.1) / 0.78));
            const pt = fpPath.getPointAtLength(travel * len);
            if (fpPkt) fpPkt.setAttribute("transform", "translate(" + pt.x.toFixed(1) + "," + pt.y.toFixed(1) + ")");
          }
          const nodes = uiLayer.querySelectorAll(".fp-node");
          nodes.forEach((nd, ni) => {
            const lit = p >= ni * 0.28;
            const c = nd.querySelector("circle");
            if (c) c.setAttribute("stroke", lit ? "#2b7fff" : "#26262b");
            const card = uiLayer.querySelector('.fp-card[data-fc="' + ni + '"] rect');
            if (card) card.setAttribute("stroke", lit ? "#2b7fff" : "#26262b");
          });
        } else if (sc.mode === "split_compare") {
          uiLayer.querySelectorAll(".split-row").forEach((row, ri) => {
            const enter = Math.max(0, Math.min(1, (p - ri * 0.15) / 0.2));
            const eased = 1 - Math.pow(1 - enter, 3);
            row.style.opacity = String(0.25 + 0.75 * eased);
            row.style.transform = "translateY(" + ((1 - eased) * 16).toFixed(1) + "px)";
          });
        } else if (sc.mode === "source_quote") {
          const wordsEls = uiLayer.querySelectorAll(".q-word");
          const totalW = Math.max(1, wordsEls.length);
          const revealIdx = Math.ceil(Math.min(1, p / 0.72) * totalW);
          wordsEls.forEach((wEl, wi) => {
            const shown = wi < revealIdx;
            wEl.style.opacity = shown ? "1" : "0.38";
            if (wEl.classList.contains("q-hl")) {
              wEl.style.color = shown && p > 0.35 ? "#2b7fff" : "#f4f4f5";
            }
          });
        }
      }

      if (showCaptions) {
        const cap = document.getElementById("captions");
        if (cap) {
          const phraseList = Array.isArray(phrases) ? phrases : [];
          let chunk = [];
          if (phraseList.length) {
            const pIdx = phraseList.findIndex((ph, i) => {
              const nextStart = phraseList[i + 1] ? phraseList[i + 1].start : Infinity;
              return time >= ph.start && time < Math.min(ph.end + 0.3, nextStart);
            });
            if (pIdx >= 0) chunk = phraseList[pIdx].words || [];
          } else if (words.length) {
            const wIdx = words.findIndex((w) => w.start <= time && w.end >= time);
            if (wIdx >= 0) chunk = words.slice(Math.max(0, wIdx - 1), wIdx + 3);
          }
          cap.style.opacity = chunk.length ? "1" : "0";
          cap.replaceChildren(...chunk.map((w) => {
            const sp = document.createElement("span");
            sp.textContent = w.text;
            if (w.start <= time && w.end >= time) sp.className = "active";
            return sp;
          }));
        }
      }
    };

    const totalDur = scenes[scenes.length - 1].endTime;
    tl.to({ t: 0 }, {
      t: totalDur,
      duration: totalDur,
      ease: "none",
      onUpdate: function() {
        renderDynamicState(this.targets()[0].t);
      }
    });

    window.__gsapSeek = function(t) {
      tl.time(t);
    };
    window.__gsapSeek(0);
  }

  return { buildMasterTimeline };
})();
`;
