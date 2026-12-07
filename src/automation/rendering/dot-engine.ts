export const DOT_ICONS: Record<string, string> = {
  laptop:
    "M4 6h16v10H4V6zm-2 12h20l-2 3H4l-2-3z",
  router:
    "M4 14h16v6H4v-6zm3-6a6 6 0 0 1 10 0m-8 3a3 3 0 0 1 6 0",
  server:
    "M4 4h16v5H4V4zm0 6h16v5H4v-5zm0 6h16v5H4v-5z",
  db:
    "M5 6c0-2 14-2 14 0v12c0 2-14 2-14 0V6zm0 4c0 2 14 2 14 0m-14 4c0 2 14 2 14 0",
  cloud:
    "M7 18h11a4 4 0 0 0 .5-8A5.5 5.5 0 0 0 8 7.5 4.5 4.5 0 0 0 7 18z",
  file:
    "M6 3h8l4 4v14H6V3zm3 8h6m-6 4h6m-6 4h4",
  shield:
    "M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z",
  lock:
    "M7 10V7a5 5 0 0 1 10 0v3m-12 0h14v11H5V10z",
  key:
    "M8 14a4 4 0 1 1 3.5-6H21v3h-2v3h-3v-3h-4.5A4 4 0 0 1 8 14z",
  wall:
    "M3 5h18v14H3V5zm0 4.5h18M3 14h18M9 5v4.5M15 5v4.5M12 9.5V14M6 9.5V14M18 9.5V14M9 14v5M15 14v5",
  guard:
    "M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-7 17c0-4 3-7 7-7s7 3 7 7",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-9.5 10h19M12 2c3 3 3 17 0 20m0-20c-3 3-3 17 0 20",
  chart:
    "M4 20h16M5 15l4-5 4 3 6-8",
  code:
    "M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14",
  phone:
    "M7 2h10v20H7V2zm4 17h2",
  mail:
    "M3 6h18v12H3V6zm0 0l9 7 9-7",
  user:
    "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-8 16c1-4 4-6 8-6s7 2 8 6",
  dollar:
    "M12 2v20m4-16H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H7",
  bolt:
    "M13 2L4 14h7l-1 8 9-12h-7l1-8z",
  check:
    "M4 12l5 5L20 6",
  warning:
    "M12 3L2 20h20L12 3zm0 7v4m0 3v1",
  network:
    "M12 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM5 16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm14 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM10.5 8.5L6.5 16m7-7.5l4 7.5M8 18.5h8",
};

export const DOT_ENGINE_BROWSER_SCRIPT = `
window.__DotEngine = (function(ICON_MAP) {
  const W = 920;
  const H = 580;
  const PARTICLE_COUNT = 2000;
  const GREY = "#52525b";
  const BLUE = "#2b7fff";
  const WHITE = "#e4e4e7";

  function createOffscreen() {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return c;
  }

  function hashIdx(i) {
    let x = (i * 2654435761) >>> 0;
    x = ((x >> 16) ^ x) * 0x45d9f3b;
    return ((x >> 16) ^ x) >>> 0;
  }

  function padToCount(pts, targetCount, seedBase) {
    if (!pts.length) {
      const fallback = [];
      for (let i = 0; i < targetCount; i++) {
        const a = (i / targetCount) * Math.PI * 2;
        const r = 40 + (hashIdx(i + seedBase) % 90);
        fallback.push({ x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r * 0.65, c: BLUE, s: 1.8 });
      }
      return fallback;
    }
    const out = [];
    for (let i = 0; i < targetCount; i++) {
      const src = pts[i % pts.length];
      out.push({ x: src.x, y: src.y, c: src.c, s: src.s || 2.1 });
    }
    return out;
  }

  function sampleCanvasPixels(canvas, step, threshold, forceColor) {
    const ctx = canvas.getContext("2d");
    const img = ctx.getImageData(0, 0, W, H).data;
    const pts = [];
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const idx = (y * W + x) * 4;
        const a = img[idx + 3];
        if (a > threshold) {
          const r = img[idx], g = img[idx + 1], b = img[idx + 2];
          let color = forceColor || GREY;
          if (!forceColor) {
            color = b > r + 40 ? BLUE : (r > 200 && g > 200 ? WHITE : GREY);
          }
          pts.push({ x, y, c: color, s: 2.2 });
        }
      }
    }
    if (pts.length > PARTICLE_COUNT) {
      const stride = pts.length / PARTICLE_COUNT;
      const reduced = [];
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        reduced.push(pts[Math.floor(i * stride)]);
      }
      return reduced;
    }
    return padToCount(pts, PARTICLE_COUNT, 17);
  }

  function sampleGrid(rows, cols, highlightCount, splitGap) {
    const rCount = Math.max(4, Math.min(26, rows || 16));
    const cCount = Math.max(6, Math.min(36, cols || 28));
    const marginX = 110;
    const marginY = 75;
    const usableW = W - marginX * 2;
    const usableH = H - marginY * 2;
    const dx = usableW / Math.max(1, cCount - 1);
    const dy = usableH / Math.max(1, rCount - 1);
    const total = rCount * cCount;
    const hl = Math.max(0, Math.min(total, highlightCount || 0));
    const pts = [];
    for (let r = 0; r < rCount; r++) {
      for (let c = 0; c < cCount; c++) {
        const idx = r * cCount + c;
        const isHl = idx >= total - hl;
        const yOffset = isHl && splitGap ? 36 : 0;
        pts.push({
          x: marginX + c * dx,
          y: marginY + r * dy + yOffset - (splitGap ? 18 : 0),
          c: isHl ? BLUE : GREY,
          s: isHl ? 2.5 : 2.1,
        });
      }
    }
    return padToCount(pts, PARTICLE_COUNT, 31);
  }

  function sampleText(text) {
    const c = createOffscreen();
    const ctx = c.getContext("2d");
    const clean = String(text || "DATA").trim().slice(0, 14);
    const fontSize = clean.length <= 3 ? 250 : clean.length <= 6 ? 175 : clean.length <= 10 ? 120 : 88;
    ctx.fillStyle = WHITE;
    ctx.font = "800 " + fontSize + "px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(clean, W / 2, H / 2);
    return sampleCanvasPixels(c, 6, 85, BLUE);
  }

  function sampleIcons(iconList, layout) {
    const items = Array.isArray(iconList) && iconList.length ? iconList.slice(0, 3) : [{ name: "network", highlight: true }];
    const c = createOffscreen();
    const ctx = c.getContext("2d");
    const isVert = layout === "vertical";
    const n = items.length;
    items.forEach((item, i) => {
      const pathD = item.pathD && item.pathD.length > 6 ? item.pathD : (ICON_MAP[item.name] || ICON_MAP.server);
      const scale = n === 1 ? 13 : n === 2 ? 9.2 : 7.2;
      const cx = isVert ? W / 2 : (n === 1 ? W / 2 : (190 + i * ((W - 380) / Math.max(1, n - 1))));
      const cy = isVert ? (n === 1 ? H / 2 : (115 + i * ((H - 230) / Math.max(1, n - 1)))) : H / 2;
      ctx.save();
      ctx.translate(cx - 12 * scale, cy - 12 * scale);
      ctx.scale(scale, scale);
      ctx.strokeStyle = item.highlight ? BLUE : WHITE;
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      try {
        ctx.stroke(new Path2D(pathD));
      } catch {}
      ctx.restore();

      if (i < n - 1) {
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = 4;
        ctx.beginPath();
        if (isVert) {
          const y1 = cy + 12 * scale + 12;
          const y2 = (115 + (i + 1) * ((H - 230) / Math.max(1, n - 1))) - 12 * scale - 12;
          ctx.moveTo(cx, y1);
          ctx.lineTo(cx, y2);
        } else {
          const x1 = cx + 12 * scale + 18;
          const x2 = (190 + (i + 1) * ((W - 380) / Math.max(1, n - 1))) - 12 * scale - 18;
          ctx.moveTo(x1, cy);
          ctx.lineTo(x2, cy);
        }
        ctx.stroke();
      }
    });
    return sampleCanvasPixels(c, 6, 70, null);
  }

  function sampleSwarm() {
    const pts = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const h = hashIdx(i + 97);
      const ang = (h % 628) / 100;
      const rad = 20 + ((h >> 8) % 160);
      pts.push({
        x: W / 2 + Math.cos(ang) * rad * 1.4,
        y: H / 2 + Math.sin(ang) * rad * 0.75,
        c: i % 3 === 0 ? WHITE : BLUE,
        s: i < 120 ? 2.8 : 0.0,
      });
    }
    return pts;
  }

  function buildShape(spec) {
    if (!spec) return sampleSwarm();
    const kind = spec.gridHighlight || spec.gridRows
      ? "grid"
      : spec.dotText && !(spec.dotIcons && spec.dotIcons.length)
        ? "text"
        : (spec.dotKind || "icons");
    if (kind === "grid") return sampleGrid(spec.gridRows, spec.gridCols, spec.gridHighlight, true);
    if (kind === "text") return sampleText(spec.dotText || spec.title);
    if (kind === "swarm") return sampleSwarm();
    return sampleIcons(spec.dotIcons, spec.dotFlow);
  }

  function drawMorph(canvas, fromPts, toPts, morphP, t, active, spec, localP) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    if (!active) return;
    const ease = morphP < 0.5 ? 4 * morphP * morphP * morphP : 1 - Math.pow(-2 * morphP + 2, 3) / 2;
    const midSwirl = Math.sin(ease * Math.PI);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const a = fromPts[i];
      const b = toPts[i];
      const scatter = midSwirl * (((hashIdx(i) % 90) - 45));
      const driftX = Math.sin(t * 2.1 + i * 0.37) * (1.2 + midSwirl * 8);
      const driftY = Math.cos(t * 1.9 + i * 0.53) * (1.2 + midSwirl * 8);
      const x = a.x + (b.x - a.x) * ease + scatter + driftX;
      const y = a.y + (b.y - a.y) * ease - scatter * 0.6 + driftY;
      const radius = a.s + (b.s - a.s) * ease;
      if (radius < 0.25) continue;
      ctx.fillStyle = ease > 0.5 ? b.c : a.c;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    if (spec && Array.isArray(spec.dotIcons) && spec.dotIcons.length && ease > 0.72) {
      const items = spec.dotIcons.slice(0, 3);
      const isVert = spec.dotFlow === "vertical";
      const n = items.length;
      const alpha = Math.min(1, (ease - 0.72) / 0.28);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "600 24px MonoUI, monospace";
      ctx.textAlign = "center";
      items.forEach((item, i) => {
        if (!item.label) return;
        const scale = n === 1 ? 13 : n === 2 ? 9.2 : 7.2;
        const cx = isVert ? W / 2 : (n === 1 ? W / 2 : (190 + i * ((W - 380) / Math.max(1, n - 1))));
        const cy = isVert ? (n === 1 ? H / 2 : (115 + i * ((H - 230) / Math.max(1, n - 1)))) : H / 2;
        ctx.fillStyle = item.highlight ? "#2b7fff" : "#a1a1aa";
        ctx.fillText(String(item.label).slice(0, 18), cx, cy + 12 * scale + 36);
      });
      if (n >= 2) {
        const pulse = (t * 0.85) % 1;
        const x0 = isVert ? W / 2 : 190;
        const y0 = isVert ? 115 : H / 2;
        const x1 = isVert ? W / 2 : (W - 190);
        const y1 = isVert ? (H - 115) : H / 2;
        const px = x0 + (x1 - x0) * pulse;
        const py = y0 + (y1 - y0) * pulse;
        ctx.fillStyle = "#2b7fff";
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return { W, H, buildShape, drawMorph, sampleSwarm };
})(${JSON.stringify(DOT_ICONS)});
`;
