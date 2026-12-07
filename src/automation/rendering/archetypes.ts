import { z } from "zod";

export const ICON_NAMES = [
  "client",
  "server",
  "db",
  "key",
  "shield",
  "cloud",
  "warning",
  "lock",
  "token",
] as const;

export type IconName = (typeof ICON_NAMES)[number];

export const ARCHETYPE_NAMES = [
  "hook_clash",
  "architecture_flow",
  "bottleneck_meter",
  "token_xray",
  "distributed_mesh",
  "verdict_matrix",
] as const;

export type ArchetypeName = (typeof ARCHETYPE_NAMES)[number];

export const ACCENT_COLORS = ["cyan", "amber", "emerald", "red"] as const;
export type AccentName = (typeof ACCENT_COLORS)[number];

const HEX_MAP: Record<AccentName, { main: string; soft: string; glow: string }> = {
  cyan: { main: "#38bdf8", soft: "rgba(56,189,248,0.16)", glow: "rgba(56,189,248,0.45)" },
  amber: { main: "#fed034", soft: "rgba(254,208,52,0.16)", glow: "rgba(254,208,52,0.45)" },
  emerald: { main: "#34d399", soft: "rgba(52,211,153,0.16)", glow: "rgba(52,211,153,0.45)" },
  red: { main: "#f87171", soft: "rgba(248,113,113,0.16)", glow: "rgba(248,113,113,0.45)" },
};

const ICON_ENUM = z
  .string()
  .optional()
  .transform((val): IconName => {
    const clean = (val ?? "").toLowerCase().trim() as IconName;
    return ICON_NAMES.includes(clean) ? clean : "server";
  });

const ACCENT_ENUM = z
  .string()
  .optional()
  .transform((val): AccentName => {
    const clean = (val ?? "").toLowerCase().trim() as AccentName;
    return ACCENT_COLORS.includes(clean) ? clean : "cyan";
  });

const ARCHETYPE_ENUM = z
  .string()
  .optional()
  .transform((val): ArchetypeName => {
    const clean = (val ?? "").toLowerCase().trim() as ArchetypeName;
    return ARCHETYPE_NAMES.includes(clean) ? clean : "architecture_flow";
  });

export const archetypeSceneInputSchema = z.object({
  beatId: z.string().min(1),
  archetype: ARCHETYPE_ENUM,
  kicker: z.string().min(1).max(40).default("ARCHITECTURE"),
  title: z.string().min(1).max(80),
  accentWord: z.string().max(32).optional(),
  takeaway: z.string().min(1).max(110),
  accent: ACCENT_ENUM,

  // hook_clash
  leftLabel: z.string().max(32).optional(),
  leftSub: z.string().max(40).optional(),
  leftIcon: ICON_ENUM,
  rightLabel: z.string().max(32).optional(),
  rightSub: z.string().max(40).optional(),
  rightIcon: ICON_ENUM,
  centerSymbol: z.string().max(12).optional(),

  // architecture_flow / distributed_mesh
  nodes: z
    .array(
      z.object({
        label: z.string().min(1).max(28),
        sublabel: z.string().max(36).optional(),
        icon: ICON_ENUM,
      }),
    )
    .optional(),
  packetLabel: z.string().max(24).optional(),
  stepNotes: z.array(z.string().max(44)).optional(),
  meshCallout: z.string().max(36).optional(),

  // bottleneck_meter
  metricLabel: z.string().max(34).optional(),
  startValue: z.number().optional(),
  endValue: z.number().optional(),
  unit: z.string().max(10).optional(),
  targetIcon: ICON_ENUM,
  compareGoodLabel: z.string().max(28).optional(),
  compareGoodPct: z.number().min(5).max(100).optional(),
  compareBadLabel: z.string().max(28).optional(),
  compareBadPct: z.number().min(5).max(100).optional(),

  // token_xray
  rawHeader: z.string().max(72).optional(),
  layers: z
    .array(
      z.object({
        tag: z.string().min(1).max(16),
        title: z.string().min(1).max(32),
        codeLines: z.array(z.string().max(48)).min(1).max(3),
        color: ACCENT_ENUM,
      }),
    )
    .optional(),

  // verdict_matrix
  leftCol: z.string().max(20).optional(),
  rightCol: z.string().max(20).optional(),
  rows: z
    .array(
      z.object({
        metric: z.string().min(1).max(24),
        leftVal: z.string().min(1).max(22),
        rightVal: z.string().min(1).max(22),
        winner: z.enum(["left", "right", "tie"]).default("tie"),
      }),
    )
    .optional(),
});

export type ArchetypeSceneSpec = z.infer<typeof archetypeSceneInputSchema>;

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function trunc(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1)}...`;
}

export const SVG_ICON_DEFS = `
<defs>
  <filter id="glow-soft" x="-30%" y="-30%" width="160%" height="160%">
    <feGaussianBlur stdDeviation="8" result="blur"/>
    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <filter id="glow-strong" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="14" result="blur"/>
    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>
  <radialGradient id="stage-halo" cx="50%" cy="48%" r="50%">
    <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.16"/>
    <stop offset="65%" stop-color="#0f172a" stop-opacity="0.04"/>
    <stop offset="100%" stop-color="#0b1120" stop-opacity="0"/>
  </radialGradient>

  <g id="ico-client">
    <rect x="-34" y="-26" width="68" height="44" rx="8" fill="#0f172a" stroke="currentColor" stroke-width="4"/>
    <line x1="-22" y1="-12" x2="18" y2="-12" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="-22" y1="-1" x2="6" y2="-1" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/>
    <path d="M-44 24 H44 L36 34 H-36 Z" fill="currentColor" opacity="0.9"/>
  </g>

  <g id="ico-server">
    <rect x="-34" y="-34" width="68" height="20" rx="5" fill="#0f172a" stroke="currentColor" stroke-width="3.5"/>
    <rect x="-34" y="-10" width="68" height="20" rx="5" fill="#0f172a" stroke="currentColor" stroke-width="3.5"/>
    <rect x="-34" y="14" width="68" height="20" rx="5" fill="#0f172a" stroke="currentColor" stroke-width="3.5"/>
    <circle cx="-20" cy="-24" r="3.5" fill="currentColor"/><circle cx="-20" cy="0" r="3.5" fill="currentColor"/><circle cx="-20" cy="24" r="3.5" fill="currentColor"/>
    <line x1="-8" y1="-24" x2="22" y2="-24" stroke="currentColor" stroke-width="3" opacity="0.5"/>
    <line x1="-8" y1="0" x2="22" y2="0" stroke="currentColor" stroke-width="3" opacity="0.5"/>
    <line x1="-8" y1="24" x2="22" y2="24" stroke="currentColor" stroke-width="3" opacity="0.5"/>
  </g>

  <g id="ico-db">
    <ellipse cx="0" cy="-24" rx="32" ry="11" fill="#0f172a" stroke="currentColor" stroke-width="3.5"/>
    <path d="M-32 -24 V20 C-32 27 32 27 32 20 V-24" fill="#0f172a" stroke="currentColor" stroke-width="3.5"/>
    <path d="M-32 -9 C-32 -2 32 -2 32 -9" fill="none" stroke="currentColor" stroke-width="3" opacity="0.7"/>
    <path d="M-32 6 C-32 13 32 13 32 6" fill="none" stroke="currentColor" stroke-width="3" opacity="0.7"/>
  </g>

  <g id="ico-key">
    <circle cx="-14" cy="0" r="16" fill="#0f172a" stroke="currentColor" stroke-width="4"/>
    <circle cx="-14" cy="0" r="5" fill="currentColor"/>
    <path d="M2 0 H34 V12 M22 0 V10" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <g id="ico-shield">
    <path d="M0 -36 L30 -24 V4 C30 22 0 36 0 36 C0 36 -30 22 -30 4 V-24 Z" fill="#0f172a" stroke="currentColor" stroke-width="4"/>
    <path d="M-12 2 L-3 12 L15 -9" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>

  <g id="ico-cloud">
    <path d="M-24 20 H26 C35 20 42 13 42 4 C42 -4 36 -11 28 -12 C25 -24 14 -32 0 -32 C-15 -32 -27 -21 -28 -6 C-36 -4 -42 3 -42 11 C-42 16 -34 20 -24 20 Z" fill="#0f172a" stroke="currentColor" stroke-width="4"/>
  </g>

  <g id="ico-warning">
    <path d="M0 -34 L36 28 H-36 Z" fill="#0f172a" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>
    <line x1="0" y1="-12" x2="0" y2="8" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
    <circle cx="0" cy="19" r="3.5" fill="currentColor"/>
  </g>

  <g id="ico-lock">
    <path d="M-16 -8 V-20 C-16 -31 16 -31 16 -20 V-8" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/>
    <rect x="-26" y="-8" width="52" height="38" rx="8" fill="#0f172a" stroke="currentColor" stroke-width="4"/>
    <circle cx="0" cy="9" r="5" fill="currentColor"/>
    <line x1="0" y1="13" x2="0" y2="21" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
  </g>

  <g id="ico-token">
    <polygon points="0,-36 31,-18 31,18 0,36 -31,18 -31,-18" fill="#0f172a" stroke="currentColor" stroke-width="4"/>
    <circle cx="0" cy="0" r="11" fill="none" stroke="currentColor" stroke-width="3.5"/>
    <circle cx="0" cy="0" r="4" fill="currentColor"/>
  </g>
</defs>`;

function renderHeaderAndTakeaway(spec: ArchetypeSceneSpec, innerSvg: string): string {
  const accent = HEX_MAP[spec.accent].main;
  let titleHtml = esc(spec.title);
  if (spec.accentWord) {
    const escapedWord = esc(spec.accentWord);
    const idx = titleHtml.toLowerCase().indexOf(escapedWord.toLowerCase());
    if (idx >= 0) {
      const matched = titleHtml.slice(idx, idx + escapedWord.length);
      titleHtml =
        titleHtml.slice(0, idx) +
        `<span style="color:${accent}">${matched}</span>` +
        titleHtml.slice(idx + escapedWord.length);
    }
  }
  return `
<div class="beat-header" data-anim>
  <div class="kicker" style="color:${accent}">${esc(spec.kicker)}</div>
  <h1 class="hero-title">${titleHtml}</h1>
</div>
<div class="svg-stage">
  <svg viewBox="0 0 900 840" width="992" height="925" style="width:100%;height:100%;display:block;overflow:visible">
    ${SVG_ICON_DEFS}
    <rect x="0" y="0" width="900" height="840" rx="28" fill="url(#stage-halo)"/>
    ${innerSvg}
  </svg>
</div>
<div class="takeaway-bar" style="border-color:${accent};background:${HEX_MAP[spec.accent].soft}" data-anim>
  <span style="color:${accent};font-weight:900;margin-right:10px">//</span>${esc(spec.takeaway)}
</div>`;
}

function buildHookClash(spec: ArchetypeSceneSpec): { html: string; animateJs: string } {
  const leftLabel = trunc(spec.leftLabel || "Sessions", 26);
  const leftSub = trunc(spec.leftSub || "Server-Side State", 34);
  const rightLabel = trunc(spec.rightLabel || "JWT Tokens", 26);
  const rightSub = trunc(spec.rightSub || "Stateless Payload", 34);
  const center = trunc(spec.centerSymbol || "VS", 8);

  const svg = `
  <line x1="120" y1="680" x2="780" y2="160" stroke="#334155" stroke-width="3" stroke-dasharray="10 12"/>
  <line class="clash-beam" x1="150" y1="650" x2="750" y2="190" stroke="#fed034" stroke-width="4" opacity="0.6"/>

  <!-- Top-Left Emblem -->
  <g class="clash-left" transform="translate(260, 230)">
    <circle r="138" fill="rgba(56,189,248,0.10)" stroke="#38bdf8" stroke-width="4"/>
    <circle class="pulse-l" r="160" fill="none" stroke="#38bdf8" stroke-width="2.5" opacity="0.35"/>
    <g transform="translate(0, -18) scale(1.65)" color="#38bdf8" filter="url(#glow-soft)">
      <use href="#ico-${spec.leftIcon}"/>
    </g>
    <text y="92" text-anchor="middle" fill="#f8fafc" font-size="34" font-weight="900">${esc(leftLabel)}</text>
    <rect x="-155" y="114" width="310" height="44" rx="22" fill="#111827" stroke="#38bdf8" stroke-width="2.5"/>
    <text y="144" text-anchor="middle" fill="#38bdf8" font-size="24" font-weight="800">${esc(leftSub)}</text>
  </g>

  <!-- Center Orbital Clash Core -->
  <g transform="translate(450, 420)">
    <circle class="orbit-ring" r="68" fill="#0b1120" stroke="#fed034" stroke-width="4" stroke-dasharray="24 14"/>
    <circle r="48" fill="#fed034" filter="url(#glow-soft)"/>
    <text y="12" text-anchor="middle" fill="#0f172a" font-size="34" font-weight="900">${esc(center)}</text>
  </g>

  <!-- Bottom-Right Emblem -->
  <g class="clash-right" transform="translate(640, 610)">
    <circle r="138" fill="rgba(254,208,52,0.10)" stroke="#fed034" stroke-width="4"/>
    <circle class="pulse-r" r="160" fill="none" stroke="#fed034" stroke-width="2.5" opacity="0.35"/>
    <g transform="translate(0, -18) scale(1.65)" color="#fed034" filter="url(#glow-soft)">
      <use href="#ico-${spec.rightIcon}"/>
    </g>
    <text y="92" text-anchor="middle" fill="#f8fafc" font-size="34" font-weight="900">${esc(rightLabel)}</text>
    <rect x="-155" y="114" width="310" height="44" rx="22" fill="#111827" stroke="#fed034" stroke-width="2.5"/>
    <text y="144" text-anchor="middle" fill="#fed034" font-size="24" font-weight="800">${esc(rightSub)}</text>
  </g>`;

  const animateJs = `
    var ease = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    var leftP = ease(p / 0.28);
    var rightP = ease((p - 0.12) / 0.28);
    var floatL = Math.sin(t * 2.2) * 8;
    var floatR = Math.cos(t * 2.2) * 8;
    var l = el.querySelector('.clash-left');
    var r = el.querySelector('.clash-right');
    if (l) l.setAttribute('transform', 'translate(' + (180 + leftP * 80) + ', ' + (230 + floatL) + ') scale(' + (0.82 + 0.18 * leftP) + ')');
    if (r) r.setAttribute('transform', 'translate(' + (720 - rightP * 80) + ', ' + (610 + floatR) + ') scale(' + (0.82 + 0.18 * rightP) + ')');
    var ring = el.querySelector('.orbit-ring');
    if (ring) ring.setAttribute('transform', 'rotate(' + ((t * 55) % 360) + ')');
    var pL = el.querySelector('.pulse-l');
    var pR = el.querySelector('.pulse-r');
    var wave = 1 + 0.09 * Math.sin(t * 3.4);
    if (pL) pL.setAttribute('transform', 'scale(' + wave + ')');
    if (pR) pR.setAttribute('transform', 'scale(' + (2 - wave) + ')');
  `;
  return { html: renderHeaderAndTakeaway(spec, svg), animateJs };
}

function buildArchitectureFlow(spec: ArchetypeSceneSpec): { html: string; animateJs: string } {
  const accent = HEX_MAP[spec.accent].main;
  const fallbackNodes = [
    { label: "Client App", sublabel: "Sends Request", icon: "client" as IconName },
    { label: "API Server", sublabel: "Checks Token", icon: "server" as IconName },
    { label: "Redis Store", sublabel: "Reads Record", icon: "db" as IconName },
  ];
  const nodes = (spec.nodes && spec.nodes.length >= 3 ? spec.nodes.slice(0, 3) : fallbackNodes).map((n) => ({
    label: trunc(n.label, 24),
    sublabel: trunc(n.sublabel || "", 30),
    icon: n.icon,
  }));
  const notes = [
    trunc(spec.stepNotes?.[0] || "1. Send Credentials", 36),
    trunc(spec.stepNotes?.[1] || "2. Verify State", 36),
    trunc(spec.stepNotes?.[2] || "3. Authorize Access", 36),
  ];
  const pktLabel = trunc(spec.packetLabel || "REQ", 14);

  const pathD = "M 230 190 C 230 330, 670 290, 670 430 C 670 570, 230 530, 230 670";
  const coords = [
    { cx: 230, cy: 150, noteX: 430, noteY: 145, anchor: "start" },
    { cx: 670, cy: 430, noteX: 470, noteY: 430, anchor: "end" },
    { cx: 230, cy: 710, noteX: 430, noteY: 710, anchor: "start" },
  ];

  const svg = `
  <!-- Highway Track + Animated Flow Path -->
  <path d="${pathD}" fill="none" stroke="#1e293b" stroke-width="14" stroke-linecap="round"/>
  <path class="flow-path" d="${pathD}" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" filter="url(#glow-soft)"/>
  <path d="${pathD}" fill="none" stroke="#fed034" stroke-width="3" stroke-dasharray="12 18" opacity="0.55"/>

  <!-- Nodes -->
  ${nodes
    .map((n, i) => {
      const c = coords[i]!;
      const note = notes[i]!;
      const boxX = c.anchor === "start" ? c.noteX : c.noteX - 410;
      return `
  <g class="flow-node-${i}" transform="translate(${c.cx}, ${c.cy})">
    <circle r="86" fill="#111827" stroke="${accent}" stroke-width="4.5"/>
    <circle class="node-ring-${i}" r="98" fill="none" stroke="#fed034" stroke-width="4" opacity="0"/>
    <g transform="translate(0, -14) scale(1.2)" color="${accent}">
      <use href="#ico-${n.icon}"/>
    </g>
    <text y="52" text-anchor="middle" fill="#f8fafc" font-size="26" font-weight="900">${esc(n.label)}</text>
  </g>
  <g class="step-pill-${i}" transform="translate(${boxX}, ${c.noteY - 48})">
    <rect width="410" height="96" rx="18" fill="#111827" stroke="#334155" stroke-width="3"/>
    <text x="24" y="42" fill="#fed034" font-size="26" font-weight="900">${esc(note)}</text>
    <text x="24" y="76" fill="#94a3b8" font-size="24" font-weight="700">${esc(n.sublabel || n.label)}</text>
  </g>`;
    })
    .join("")}

  <!-- Animated Packet -->
  <g class="pkt-group" transform="translate(230, 190)">
    <circle r="22" fill="#fed034" filter="url(#glow-strong)" opacity="0.45"/>
    <circle r="13" fill="#fed034" stroke="#0f172a" stroke-width="3"/>
    <rect x="-54" y="-44" width="108" height="30" rx="15" fill="#fed034"/>
    <text y="-23" text-anchor="middle" fill="#0f172a" font-size="20" font-weight="900">${esc(pktLabel)}</text>
  </g>`;

  const animateJs = `
    var path = el.querySelector('.flow-path');
    if (path && path.getTotalLength) {
      var len = path.getTotalLength();
      path.style.strokeDasharray = String(len);
      var drawP = Math.min(1, p / 0.35);
      path.style.strokeDashoffset = String(len * (1 - drawP));
      var travel = Math.max(0, Math.min(1, (p - 0.12) / 0.78));
      var pt = path.getPointAtLength(travel * len);
      var pkt = el.querySelector('.pkt-group');
      if (pkt) pkt.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ', ' + pt.y.toFixed(1) + ')');
    }
    for (var i = 0; i < 3; i++) {
      var active = p >= i * 0.3 && p <= (i + 1) * 0.36 + 0.12;
      var ring = el.querySelector('.node-ring-' + i);
      if (ring) ring.setAttribute('opacity', active ? String(0.65 + 0.35 * Math.sin(t * 6)) : '0.12');
      var pill = el.querySelector('.step-pill-' + i);
      var rect = pill ? pill.querySelector('rect') : null;
      if (rect) rect.setAttribute('stroke', p >= i * 0.28 ? '#fed034' : '#334155');
    }
  `;
  return { html: renderHeaderAndTakeaway(spec, svg), animateJs };
}

function buildBottleneckMeter(spec: ArchetypeSceneSpec): { html: string; animateJs: string } {
  const start = spec.startValue ?? 12;
  const end = spec.endValue ?? 240;
  const unit = trunc(spec.unit || "ms", 10);
  const metricLabel = trunc(spec.metricLabel || "DB Query Latency", 32);
  const goodLabel = trunc(spec.compareGoodLabel || "Local Verify", 26);
  const goodPct = Math.max(8, Math.min(95, spec.compareGoodPct ?? 14));
  const badLabel = trunc(spec.compareBadLabel || "Shared DB Lookup", 26);
  const badPct = Math.max(15, Math.min(98, spec.compareBadPct ?? 90));

  const dots = Array.from({ length: 8 }, (_, idx) => {
    const startX = 110 + (idx % 4) * 225;
    return `<circle class="storm-dot" data-idx="${idx}" cx="${startX}" cy="40" r="12" fill="#38bdf8" filter="url(#glow-soft)"/>`;
  }).join("");

  const svg = `
  <!-- Top Traffic Storm + Straining Target Node -->
  <rect x="40" y="20" width="820" height="430" rx="26" fill="#111827" stroke="#334155" stroke-width="3.5"/>
  <text x="78" y="72" fill="#94a3b8" font-size="24" font-weight="800" letter-spacing="1.5">CONCURRENT TRAFFIC SPIKE</text>
  ${dots}
  <g transform="translate(260, 270)">
    <circle class="shockwave" r="110" fill="none" stroke="#f87171" stroke-width="4" opacity="0.4"/>
    <circle r="86" fill="#0f172a" stroke="#f87171" stroke-width="5"/>
    <g transform="scale(1.4)" color="#f87171" filter="url(#glow-soft)">
      <use href="#ico-${spec.targetIcon}"/>
    </g>
  </g>
  <g transform="translate(420, 175)">
    <text x="0" y="20" fill="#94a3b8" font-size="26" font-weight="800">${esc(metricLabel)}</text>
    <text class="live-counter" x="0" y="128" fill="#f87171" font-size="108" font-weight="900">${start}${esc(unit)}</text>
    <rect x="0" y="152" width="380" height="44" rx="22" fill="rgba(248,113,113,0.16)" stroke="#f87171" stroke-width="2.5"/>
    <text class="status-flag" x="190" y="182" text-anchor="middle" fill="#f87171" font-size="24" font-weight="900">SATURATION RISING</text>
  </g>

  <!-- Bottom Dual Gauge Showdown -->
  <rect x="40" y="485" width="820" height="325" rx="26" fill="#111827" stroke="#334155" stroke-width="3.5"/>
  <text x="78" y="542" fill="#f8fafc" font-size="28" font-weight="900">${esc(goodLabel)}</text>
  <text class="pct-good" x="822" y="542" text-anchor="end" fill="#34d399" font-size="28" font-weight="900">0%</text>
  <rect x="78" y="562" width="744" height="52" rx="26" fill="#0b1120" stroke="#334155" stroke-width="3"/>
  <rect class="bar-good" x="78" y="562" width="60" height="52" rx="26" fill="#34d399" filter="url(#glow-soft)"/>

  <text x="78" y="682" fill="#f8fafc" font-size="28" font-weight="900">${esc(badLabel)}</text>
  <text class="pct-bad" x="822" y="682" text-anchor="end" fill="#f87171" font-size="28" font-weight="900">0%</text>
  <rect x="78" y="702" width="744" height="52" rx="26" fill="#0b1120" stroke="#334155" stroke-width="3"/>
  <rect class="bar-bad" x="78" y="702" width="60" height="52" rx="26" fill="#f87171" filter="url(#glow-soft)"/>`;

  const animateJs = `
    var eased = 1 - Math.pow(1 - Math.min(1, p / 0.78), 2.5);
    var cur = Math.round(${start} + (${end} - ${start}) * eased);
    var counter = el.querySelector('.live-counter');
    if (counter) counter.textContent = String(cur) + ${JSON.stringify(unit)};
    var barG = el.querySelector('.bar-good');
    var barB = el.querySelector('.bar-bad');
    var curGood = Math.round(${goodPct} * eased);
    var curBad = Math.round(${badPct} * eased);
    if (barG) barG.setAttribute('width', String(Math.max(52, 744 * (curGood / 100))));
    if (barB) barB.setAttribute('width', String(Math.max(52, 744 * (curBad / 100))));
    var txtG = el.querySelector('.pct-good');
    var txtB = el.querySelector('.pct-bad');
    if (txtG) txtG.textContent = curGood + '% load';
    if (txtB) txtB.textContent = curBad + '% load';
    var sw = el.querySelector('.shockwave');
    if (sw) {
      var rp = (t * 1.4) % 1;
      sw.setAttribute('r', String(86 + rp * 65));
      sw.setAttribute('opacity', String((1 - rp) * 0.75));
    }
    el.querySelectorAll('.storm-dot').forEach((dot, idx) => {
      var dp = (t * 0.9 + idx * 0.14) % 1;
      var sx = 100 + (idx % 4) * 230;
      var cx = sx + (260 - sx) * dp;
      var cy = 50 + 210 * dp;
      dot.setAttribute('cx', cx.toFixed(1));
      dot.setAttribute('cy', cy.toFixed(1));
      dot.setAttribute('fill', p > 0.45 ? '#f87171' : '#38bdf8');
    });
    var flag = el.querySelector('.status-flag');
    if (flag) flag.textContent = p > 0.6 ? 'BOTTLENECK HIT' : 'SATURATION RISING';
  `;
  return { html: renderHeaderAndTakeaway(spec, svg), animateJs };
}

function buildTokenXray(spec: ArchetypeSceneSpec): { html: string; animateJs: string } {
  const rawHeader = trunc(spec.rawHeader || "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.SflKxwRJSMe", 62);
  const fallbackLayers = [
    { tag: "HEADER", title: "Algorithm & Format", codeLines: ['"alg": "HS256"', '"typ": "JWT"'], color: "cyan" as AccentName },
    { tag: "PAYLOAD", title: "Verified Claims", codeLines: ['"sub": "user_9481"', '"role": "admin"'], color: "emerald" as AccentName },
    { tag: "SIGNATURE", title: "Tamper-Proof Seal", codeLines: ["HMACSHA256(hdr + payload,", "  SERVER_SECRET)"], color: "amber" as AccentName },
  ];
  const layers = (spec.layers && spec.layers.length >= 2 ? spec.layers.slice(0, 3) : fallbackLayers).map((l) => ({
    tag: trunc(l.tag, 14),
    title: trunc(l.title, 28),
    codeLines: l.codeLines.slice(0, 2).map((line) => trunc(line, 44)),
    color: HEX_MAP[l.color].main,
    soft: HEX_MAP[l.color].soft,
  }));

  const svg = `
  <!-- Compact Top Payload Pill -->
  <rect x="40" y="18" width="820" height="86" rx="18" fill="#111827" stroke="#38bdf8" stroke-width="3"/>
  <text x="450" y="70" text-anchor="middle" fill="#f8fafc" font-family="monospace" font-size="24" font-weight="700">${esc(rawHeader)}</text>

  <!-- Split Connector Rays -->
  ${layers
    .map((l, i) => {
      const y = 165 + i * 224;
      const startX = 200 + i * 250;
      return `
  <path class="xray-ray-${i}" d="M ${startX} 104 C ${startX} 140, 120 ${y - 25}, 120 ${y}" fill="none" stroke="${l.color}" stroke-width="3.5" stroke-dasharray="8 8"/>
  <g class="xray-layer-${i}" transform="translate(40, ${y})">
    <rect class="layer-box" width="820" height="192" rx="22" fill="#111827" stroke="${l.color}" stroke-width="4"/>
    <rect x="24" y="22" width="180" height="44" rx="12" fill="${l.color}"/>
    <text x="114" y="52" text-anchor="middle" fill="#0f172a" font-size="24" font-weight="900">${esc(l.tag)}</text>
    <text x="228" y="54" fill="#f8fafc" font-size="30" font-weight="900">${esc(l.title)}</text>
    <rect x="24" y="84" width="772" height="86" rx="14" fill="#0b1120" stroke="#334155" stroke-width="2"/>
    <text x="46" y="122" fill="${l.color}" font-family="monospace" font-size="26" font-weight="700">${esc(l.codeLines[0] || "")}</text>
    <text x="46" y="156" fill="#cbd5e1" font-family="monospace" font-size="25" font-weight="700">${esc(l.codeLines[1] || "")}</text>
  </g>`;
    })
    .join("")}`;

  const animateJs = `
    var count = ${layers.length};
    var activeIdx = Math.min(count - 1, Math.floor(p * count));
    for (var i = 0; i < count; i++) {
      var g = el.querySelector('.xray-layer-' + i);
      var yBase = 165 + i * 224;
      var enter = Math.max(0, Math.min(1, (p - i * 0.1) / 0.2));
      var slide = (1 - Math.pow(1 - enter, 3)) * 28;
      if (g) {
        g.setAttribute('transform', 'translate(40, ' + (yBase + 28 - slide) + ')');
        g.setAttribute('opacity', i === activeIdx ? '1' : '0.68');
        var box = g.querySelector('.layer-box');
        if (box) box.setAttribute('stroke-width', i === activeIdx ? '6' : '3');
      }
    }
  `;
  return { html: renderHeaderAndTakeaway(spec, svg), animateJs };
}

function buildDistributedMesh(spec: ArchetypeSceneSpec): { html: string; animateJs: string } {
  const accent = HEX_MAP[spec.accent].main;
  const fallbackNodes = [
    { label: "Auth Edge", sublabel: "Verified 1ms", icon: "shield" as IconName },
    { label: "Orders API", sublabel: "Verified 1ms", icon: "server" as IconName },
    { label: "Billing API", sublabel: "Verified 1ms", icon: "cloud" as IconName },
  ];
  const nodes = (spec.nodes && spec.nodes.length >= 3 ? spec.nodes.slice(0, 3) : fallbackNodes).map((n) => ({
    label: trunc(n.label, 20),
    sublabel: trunc(n.sublabel || "Verified", 22),
    icon: n.icon,
  }));
  const callout = trunc(spec.meshCallout || "0 DB CALLS NEEDED", 30);

  const targets = [
    { x: 170, y: 545, path: "M 450 225 C 330 330, 170 360, 170 460" },
    { x: 450, y: 690, path: "M 450 225 L 450 605" },
    { x: 730, y: 545, path: "M 450 225 C 570 330, 730 360, 730 460" },
  ];

  const svg = `
  <!-- Central Emitter Hub -->
  <g class="mesh-hub" transform="translate(450, 145)">
    <circle class="hub-ring" r="106" fill="none" stroke="${accent}" stroke-width="3.5" opacity="0.45"/>
    <circle r="86" fill="#111827" stroke="${accent}" stroke-width="5"/>
    <g transform="translate(0, -14) scale(1.25)" color="${accent}" filter="url(#glow-soft)">
      <use href="#ico-token"/>
    </g>
    <text y="54" text-anchor="middle" fill="#f8fafc" font-size="25" font-weight="900">${esc(trunc(spec.packetLabel || "SIGNED JWT", 18))}</text>
  </g>

  <!-- Floating Callout Badge -->
  <rect x="275" y="295" width="350" height="54" rx="27" fill="#0b1120" stroke="#34d399" stroke-width="3"/>
  <text x="450" y="330" text-anchor="middle" fill="#34d399" font-size="24" font-weight="900">${esc(callout)}</text>

  <!-- Conduits + Service Nodes -->
  ${nodes
    .map((n, i) => {
      const tgt = targets[i]!;
      return `
  <path d="${tgt.path}" fill="none" stroke="#1e293b" stroke-width="10" stroke-linecap="round"/>
  <path class="mesh-path-${i}" d="${tgt.path}" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
  <circle class="mesh-pkt-${i}" cx="450" cy="225" r="13" fill="#fed034" filter="url(#glow-strong)"/>
  <g class="mesh-node-${i}" transform="translate(${tgt.x}, ${tgt.y})">
    <polygon class="hex-bg" points="0,-96 86,-48 86,48 0,96 -86,48 -86,-48" fill="#111827" stroke="#334155" stroke-width="4.5"/>
    <g transform="translate(0, -22) scale(1.15)" color="#38bdf8">
      <use href="#ico-${n.icon}"/>
    </g>
    <text y="38" text-anchor="middle" fill="#f8fafc" font-size="24" font-weight="900">${esc(n.label)}</text>
    <text class="node-status-${i}" y="68" text-anchor="middle" fill="#94a3b8" font-size="20" font-weight="800">${esc(n.sublabel)}</text>
  </g>`;
    })
    .join("")}`;

  const animateJs = `
    var hr = el.querySelector('.hub-ring');
    if (hr) hr.setAttribute('transform', 'scale(' + (1 + 0.08 * Math.sin(t * 4)) + ')');
    for (var i = 0; i < 3; i++) {
      var mp = el.querySelector('.mesh-path-' + i);
      var pkt = el.querySelector('.mesh-pkt-' + i);
      if (mp && mp.getTotalLength) {
        var len = mp.getTotalLength();
        mp.style.strokeDasharray = String(len);
        var drawP = Math.min(1, p / 0.32);
        mp.style.strokeDashoffset = String(len * (1 - drawP));
        var travel = Math.max(0, Math.min(1, (p - 0.14 - i * 0.06) / 0.48));
        var pt = mp.getPointAtLength(travel * len);
        if (pkt) pkt.setAttribute('transform', 'translate(' + (pt.x - 450).toFixed(1) + ', ' + (pt.y - 225).toFixed(1) + ')');
      }
      var arrived = p >= 0.48 + i * 0.08;
      var node = el.querySelector('.mesh-node-' + i);
      var hex = node ? node.querySelector('.hex-bg') : null;
      var st = el.querySelector('.node-status-' + i);
      if (hex) hex.setAttribute('stroke', arrived ? '#34d399' : '#334155');
      if (st) st.setAttribute('fill', arrived ? '#34d399' : '#94a3b8');
    }
  `;
  return { html: renderHeaderAndTakeaway(spec, svg), animateJs };
}

function buildVerdictMatrix(spec: ArchetypeSceneSpec): { html: string; animateJs: string } {
  const leftCol = trunc(spec.leftCol || "Sessions", 18);
  const rightCol = trunc(spec.rightCol || "JWT", 18);
  const fallbackRows = [
    { metric: "State", leftVal: "Server DB", rightVal: "Stateless", winner: "right" as const },
    { metric: "Scaling", leftVal: "Shared Cache", rightVal: "Zero-DB", winner: "right" as const },
    { metric: "Revoke", leftVal: "Instant", rightVal: "Hard", winner: "left" as const },
  ];
  const rows = (spec.rows && spec.rows.length > 0 ? spec.rows.slice(0, 4) : fallbackRows).map((r) => ({
    metric: trunc(r.metric, 18),
    leftVal: trunc(r.leftVal, 18),
    rightVal: trunc(r.rightVal, 18),
    winner: r.winner,
  }));

  const rowH = Math.min(154, Math.floor(640 / rows.length));
  const svg = `
  <!-- Column Headers -->
  <rect x="40" y="28" width="820" height="86" rx="20" fill="#111827" stroke="#334155" stroke-width="3.5"/>
  <text x="190" y="82" text-anchor="middle" fill="#94a3b8" font-size="28" font-weight="900">FACTOR</text>
  <text x="480" y="82" text-anchor="middle" fill="#38bdf8" font-size="32" font-weight="900">${esc(leftCol)}</text>
  <text x="740" y="82" text-anchor="middle" fill="#fed034" font-size="32" font-weight="900">${esc(rightCol)}</text>

  <!-- Animated Rows -->
  ${rows
    .map((r, i) => {
      const y = 138 + i * (rowH + 22);
      const lWin = r.winner === "left";
      const rWin = r.winner === "right";
      return `
  <g class="vm-row-${i}" transform="translate(40, ${y})">
    <rect width="820" height="${rowH}" rx="22" fill="#111827" stroke="#334155" stroke-width="3"/>
    <text x="36" y="${Math.round(rowH * 0.57)}" fill="#f8fafc" font-size="28" font-weight="900">${esc(r.metric)}</text>
    <rect x="315" y="22" width="235" height="${rowH - 44}" rx="16" fill="${lWin ? "rgba(52,211,153,0.18)" : "#0b1120"}" stroke="${lWin ? "#34d399" : "#1e293b"}" stroke-width="3"/>
    <text x="432" y="${Math.round(rowH * 0.57)}" text-anchor="middle" fill="${lWin ? "#34d399" : "#cbd5e1"}" font-size="27" font-weight="800">${esc(r.leftVal)}</text>
    <rect x="570" y="22" width="235" height="${rowH - 44}" rx="16" fill="${rWin ? "rgba(52,211,153,0.18)" : "#0b1120"}" stroke="${rWin ? "#34d399" : "#1e293b"}" stroke-width="3"/>
    <text x="688" y="${Math.round(rowH * 0.57)}" text-anchor="middle" fill="${rWin ? "#34d399" : "#cbd5e1"}" font-size="27" font-weight="800">${esc(r.rightVal)}</text>
  </g>`;
    })
    .join("")}`;

  const animateJs = `
    var n = ${rows.length};
    for (var i = 0; i < n; i++) {
      var row = el.querySelector('.vm-row-' + i);
      var yTarget = 138 + i * (${rowH} + 22);
      var enter = Math.max(0, Math.min(1, (p - i * 0.14) / 0.22));
      var eased = 1 - Math.pow(1 - enter, 3);
      if (row) {
        row.setAttribute('transform', 'translate(' + (40 + (1 - eased) * 55) + ', ' + yTarget + ')');
        row.setAttribute('opacity', String(0.25 + 0.75 * eased));
      }
    }
  `;
  return { html: renderHeaderAndTakeaway(spec, svg), animateJs };
}

export function compileArchetypeScene(spec: ArchetypeSceneSpec): {
  beatId: string;
  html: string;
  animateJs: string;
} {
  let compiled: { html: string; animateJs: string };
  switch (spec.archetype) {
    case "hook_clash":
      compiled = buildHookClash(spec);
      break;
    case "bottleneck_meter":
      compiled = buildBottleneckMeter(spec);
      break;
    case "token_xray":
      compiled = buildTokenXray(spec);
      break;
    case "distributed_mesh":
      compiled = buildDistributedMesh(spec);
      break;
    case "verdict_matrix":
      compiled = buildVerdictMatrix(spec);
      break;
    case "architecture_flow":
    default:
      compiled = buildArchitectureFlow(spec);
      break;
  }
  return { beatId: spec.beatId, ...compiled };
}
