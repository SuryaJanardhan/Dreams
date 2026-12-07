import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright";
import sharp from "sharp";
import type {
  CaptionTrack,
  ContentPlan,
  Narration,
  RenderedVideo,
  ValidatedAsset,
  VisualObject,
  VisualPlan,
  VisualThemePreset,
  Workspace,
} from "../domain.js";
import type { Config } from "../operations/config.js";
import { command, measureMix, probe } from "../operations/media.js";
import { captionAt, captionPhrases } from "./caption-layout.js";
import { renderObject } from "./components.js";
import {
  compileTimeline,
  evaluateTimelineAt,
  type FrameState,
} from "./timeline.js";

const css = `
@font-face{font-family:Diagram;src:url(data:font/ttf;base64,__FONT__)}
*{box-sizing:border-box}html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background-color:#f6f6f4;background-image:radial-gradient(#d3d3cd 1.5px, transparent 1.5px);background-size:28px 28px;color:#151515;font-family:Diagram,Arial,sans-serif}
#progress-container{position:absolute;left:0;top:0;width:1080px;height:8px;background:rgba(0,0,0,0.08);z-index:99}#progress-bar{height:100%;width:0%;background:#fed034}
#header-badge{position:absolute;left:36px;top:32px;display:flex;align-items:center;gap:12px;z-index:98}.badge-pill{background:#151515;color:#fed034;font-size:17px;font-weight:800;letter-spacing:1.5px;padding:6px 14px;border-radius:6px;text-transform:uppercase}.badge-sub{color:#666;font-size:16px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase}
#yellow{position:absolute;left:0;top:80px;width:250px;height:18px;background:#e7c536;display:none}#black{position:absolute;left:250px;top:80px;width:76px;height:18px;background:#151515;display:none}
#scene{position:absolute;left:45px;top:100px;width:900px;height:1250px;overflow:hidden;transform:scale(1.10);transform-origin:top left}#camera{position:absolute;inset:0;width:900px;height:1250px;transform-origin:0 0}#spotlight{position:absolute;width:620px;height:620px;border-radius:50%;background:radial-gradient(circle,rgba(254,208,52,0.18) 0%,rgba(40,120,208,0.08) 42%,transparent 72%);pointer-events:none;transform:translate(-50%,-50%);opacity:0;z-index:0}#connectors{position:absolute;inset:0;width:900px;height:1250px;overflow:visible;z-index:1}#objects{position:absolute;inset:0;z-index:2}
.connector-base{fill:none;stroke:rgba(21,21,21,0.16);stroke-width:6;stroke-linecap:round;stroke-linejoin:round}.connector{fill:none;stroke:#2878d0;stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 4px rgba(40,120,208,0.28))}.connector.transfer{stroke:#2878d0;stroke-width:5}.connector.branch{stroke:#3f8f62}.connector-flash{fill:none;stroke:#fed034;stroke-width:7;stroke-linecap:round;filter:drop-shadow(0 0 8px rgba(254,208,52,0.9))}.packet-halo{fill:rgba(40,120,208,0.28)}.packet{fill:#2878d0;stroke:#ffffff;stroke-width:3;filter:drop-shadow(0 0 10px rgba(40,120,208,0.85))}
.object{position:absolute;opacity:0;transform-origin:center;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#151515;overflow:hidden;container-type:size;box-sizing:border-box}
.card-node{background:#ffffff;border:3.5px solid #151515;border-radius:18px;box-shadow:6px 7px 0 color-mix(in srgb,var(--accent) 30%,rgba(20,20,24,0.12));padding:8px 10px}
.kind-token.card-node{border-radius:999px;border-left:14px solid var(--accent);background:linear-gradient(135deg,#ffffff 0%,color-mix(in srgb,var(--accent) 10%,#ffffff) 100%);padding:10px 24px}
.kind-database.card-node{border-radius:22px 22px 34px 34px;border-bottom-width:7px;background:linear-gradient(180deg,#ffffff 0%,#f1f5f9 100%)}
.kind-queue.card-node{border-radius:10px;border-top:10px solid var(--accent);background:#fffdf5}
.kind-lock.card-node{border-radius:26px;background:color-mix(in srgb,var(--accent) 7%,#ffffff)}
.kind-server-cluster.card-node{box-shadow:6px 7px 0 #ffffff,9px 10px 0 #151515,14px 15px 0 color-mix(in srgb,var(--accent) 28%,rgba(20,20,24,0.14))}
.card-indicator{position:absolute;top:8px;right:8px;width:12px;height:12px;border-radius:50%;background:var(--accent);box-shadow:0 0 8px var(--accent),0 0 16px var(--accent)}
.card-node.focused{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent),0 0 34px color-mix(in srgb,var(--accent) 65%,transparent),10px 14px 0 color-mix(in srgb,var(--accent) 50%,#151515);z-index:20}
.card-node.failing{border-color:#cf4e46;box-shadow:0 0 0 4px rgba(207,78,70,0.55),0 0 32px rgba(207,78,70,0.6),8px 10px 0 #cf4e46}
.card-node.succeeding{border-color:#3f8f62;box-shadow:0 0 0 4px rgba(63,143,98,0.55),0 0 32px rgba(63,143,98,0.58),8px 10px 0 #3f8f62}
.card-node.expiring{border-style:dashed;border-color:#d97706;box-shadow:0 0 0 3px rgba(231,197,54,0.6),0 0 26px rgba(231,197,54,0.5)}
.card-node .illustration{width:100%;height:calc(100% - 46px);max-height:58%;overflow:visible}
.card-node .object-label{font-size:clamp(17px,8cqw,28px);line-height:1.12;font-weight:700;white-space:normal;overflow-wrap:anywhere;max-width:100%;max-height:26%;overflow:hidden}
.card-node .object-detail{font-size:clamp(12px,5.5cqw,19px);line-height:1.15;font-weight:500;margin-top:2px;max-width:100%;max-height:18%;overflow:hidden;color:#444}
.illustration{width:100%;height:calc(100% - 48px);overflow:visible}.ink{stroke:#151515;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}.no-fill{fill:none}.paper-fill{fill:#fff}.semantic-fill{fill:color-mix(in srgb,var(--accent) 16%,white)}.warning-fill{fill:#e7c536}.accent-fill{fill:var(--accent);stroke:#151515;stroke-width:2}.accent-line{fill:none;stroke:var(--accent);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.organic-outline{stroke:#151515;stroke-width:3.2;stroke-linejoin:round}
.object-label{font-size:clamp(22px,11cqw,42px);line-height:1.08;font-weight:700;white-space:normal;overflow-wrap:anywhere;max-width:100%;max-height:42%;overflow:hidden}.object-detail{font-size:clamp(16px,8cqw,28px);line-height:1.12;font-weight:500;margin-top:6px;max-width:100%;overflow:hidden}.free-label{font-size:clamp(22px,12cqw,48px);line-height:1.15;text-align:left;width:100%;overflow-wrap:anywhere;overflow:hidden}
.designed-card{width:100%;height:100%;background:#fff;border:3.5px solid #151515;border-radius:18px;overflow:hidden;text-align:left;box-shadow:7px 8px 0 color-mix(in srgb,var(--accent) 28%,white);display:flex;flex-direction:column}
.card-heading{background:#151515;color:#fed034;padding:12px 18px;font-size:clamp(18px,8.5cqw,30px);font-weight:800;letter-spacing:0.5px;overflow:hidden;flex-shrink:0}
.table-row{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;flex:1;align-items:stretch;border-top:2.5px solid #151515;font-size:clamp(15px,6.5cqw,24px);overflow:hidden;background:#fff}
.table-row:nth-child(even){background:#f9fafb}
.table-row[data-row="0"]{background:#f1f5f9;font-weight:700;color:#0f172a}
.table-row span{padding:12px 16px;line-height:1.24;border-right:2px solid #e2e8f0;overflow:hidden;overflow-wrap:break-word;display:flex;align-items:center}
.table-row span:last-child{border:0}
.code-card{font-family:monospace}.code-lines{padding:12px;overflow:hidden}.code-line{font-size:clamp(11px,5cqw,21px);line-height:1.35;padding:2px 6px;border-radius:5px;overflow:hidden;text-overflow:ellipsis}.code-line>span{display:inline-block;width:30px;color:#777;margin-right:8px}.code-line.highlighted{background:color-mix(in srgb,var(--accent) 22%,white)}
.image-frame{width:100%;height:calc(100% - 45px);border:4px solid #151515;border-radius:18px;overflow:hidden;background:#fff}.image-frame img{width:100%;height:calc(100% - 30px);object-fit:contain}.browser-dots{height:30px;padding:3px 10px;text-align:left;background:#f1f1ed;border-bottom:3px solid #151515;font-size:15px}
.focused .illustration{filter:drop-shadow(0 0 7px rgba(40,120,208,.38))}.focused .object-label{color:#2878d0}
#captions{position:absolute;left:50px;top:1540px;width:980px;min-height:140px;max-height:260px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:10px 16px;padding:8px;font-size:50px;line-height:1.24;font-weight:800;text-align:center;color:#1e293b;overflow:hidden}
#captions span{display:inline-block;padding:2px 8px;border-radius:8px;transition:transform 0.08s,color 0.08s;color:#334155}
#captions span.active{color:#111827;background:#fed034;border-radius:10px;box-shadow:0 4px 16px rgba(254,208,52,0.75);font-weight:900;transform:translateY(-2px) scale(1.1)}
#hook-banner{position:absolute;left:48px;right:48px;top:92px;background:rgba(15,23,42,0.94);color:#f8fafc;border:3.5px solid #fed034;border-radius:18px;padding:14px 22px;display:flex;align-items:center;gap:16px;box-shadow:0 14px 34px rgba(0,0,0,0.34);z-index:95;pointer-events:none;transform-origin:center}
#hook-banner .hook-badge{background:#fed034;color:#111827;font-size:15px;font-weight:900;letter-spacing:1.2px;padding:6px 12px;border-radius:8px;text-transform:uppercase;shrink:0;white-space:nowrap}
#hook-banner .hook-headline{font-size:24px;line-height:1.2;font-weight:800;color:#ffffff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body[data-theme="split-comparison"]{background-image:radial-gradient(rgba(15,23,42,0.16) 1.5px, transparent 1.5px),linear-gradient(90deg, rgba(40,120,208,0.06) 0 50%, rgba(231,197,54,0.08) 50% 100%);background-size:28px 28px, 100% 100%}
body[data-theme="terminal-dark"]{background-color:#0b1120;background-image:radial-gradient(rgba(148,163,184,0.18) 1.5px, transparent 1.5px);background-size:28px 28px;color:#e2e8f0}
body[data-theme="terminal-dark"] .badge-pill{background:#38bdf8;color:#0f172a}
body[data-theme="terminal-dark"] .badge-sub{color:#94a3b8}
body[data-theme="terminal-dark"] .card-node,body[data-theme="terminal-dark"] .designed-card{background:#111827;color:#f8fafc;border-color:color-mix(in srgb,var(--accent) 75%,#475569)}
body[data-theme="terminal-dark"] .card-node .object-detail{color:#cbd5e1}
body[data-theme="terminal-dark"] .object{color:#f8fafc}
body[data-theme="terminal-dark"] .ink{stroke:#cbd5e1}
body[data-theme="terminal-dark"] .paper-fill{fill:#1e293b}
body[data-theme="terminal-dark"] .semantic-fill{fill:color-mix(in srgb,var(--accent) 26%,#0f172a)}
body[data-theme="terminal-dark"] .connector-base{stroke:rgba(226,232,240,0.16)}
body[data-theme="terminal-dark"] .table-row{background:#0f172a;border-top-color:#334155;color:#f1f5f9}
body[data-theme="terminal-dark"] .table-row:nth-child(even){background:#1e293b}
body[data-theme="terminal-dark"] .table-row[data-row="0"]{background:#1e293b;color:#38bdf8}
body[data-theme="terminal-dark"] #captions span{color:#cbd5e1}
body[data-theme="terminal-dark"] #captions span.active{color:#0f172a;background:#38bdf8;box-shadow:0 4px 16px rgba(56,189,248,0.65)}
`;

interface PositionedObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
export function objectGeometryErrors(
  expected: Pick<VisualObject, "id" | "box">[],
  actual: PositionedObject[],
) {
  const errors: string[] = [];
  for (const object of expected) {
    const found = actual.find((candidate) => candidate.id === object.id);
    if (!found) {
      errors.push(`Visual object missing: ${object.id}`);
      continue;
    }
    if (
      Math.abs(found.x - object.box.x) > 3 ||
      Math.abs(found.y - object.box.y) > 3
    )
      errors.push(`Visual object position drifted: ${object.id}`);
    if (
      Math.abs(found.width - object.box.width) > 3 ||
      Math.abs(found.height - object.box.height) > 3
    )
      errors.push(`Visual object size drifted: ${object.id}`);
  }
  return errors;
}

async function imageData(assets: ValidatedAsset[]) {
  return Object.fromEntries(
    await Promise.all(
      assets.map(async (asset) => [
        asset.id,
        `data:${asset.path.endsWith(".png") ? "image/png" : "image/jpeg"};base64,${(await readFile(asset.path)).toString("base64")}`,
      ]),
    ),
  );
}
function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function setupPage(
  page: Page,
  config: Pick<Config, "root">,
  content: ContentPlan,
  plan: VisualPlan,
  assets: ValidatedAsset[],
  theme: VisualThemePreset,
) {
  const font = await readFile(
    resolve(config.root, "fonts/BalsamiqSans-Bold.ttf"),
  );
  const images = await imageData(assets);
  const objects = plan.world
    .map((object) => renderObject(object, plan.proposedPrimitives, images))
    .join("");
  const badgeSub = escapeHtml((content.type || "deep dive").toUpperCase());
  const hookHeadline = escapeHtml(content.title || "System Breakdown");
  await page.setContent(
    `<style>${css.replace("__FONT__", font.toString("base64"))}</style><div id="progress-container"><div id="progress-bar"></div></div><div id="header-badge"><span class="badge-pill">SYSTEM ARCHITECTURE</span><span class="badge-sub">${badgeSub}</span></div><div id="yellow"></div><div id="black"></div><div id="scene"><div id="camera"><div id="spotlight"></div><svg id="connectors"></svg><div id="objects">${objects}</div></div></div><div id="hook-banner"><span class="hook-badge">${badgeSub}</span><div class="hook-headline">${hookHeadline}</div></div><div id="captions"></div>`,
  );
  await page.evaluate((activeTheme) => {
    document.body.dataset.theme = activeTheme;
  }, theme);
  await page.waitForFunction(() =>
    [...document.images].every((image) => image.complete),
  );
}

async function setFrame(
  page: Page,
  state: FrameState,
  words: CaptionTrack["words"],
  time: number,
  duration = 60,
) {
  await page.evaluate(
    ({ state, words, time, duration }) => {
      const progressBar = document.getElementById("progress-bar");
      if (progressBar && duration > 0) {
        progressBar.style.width = `${Math.min(100, (time / duration) * 100)}%`;
      }
      const hookBanner = document.getElementById("hook-banner");
      if (hookBanner) {
        if (time <= 1.85) {
          const enter = Math.min(1, 0.88 + (time / 0.18) * 0.12);
          const exit = time > 1.45 ? Math.max(0, 1 - (time - 1.45) / 0.4) : 1;
          const opacity = enter * exit;
          const scale = 0.94 + 0.06 * enter + Math.sin(time * 4.5) * 0.012;
          const slideY = (1 - exit) * -32;
          hookBanner.style.opacity = String(opacity);
          hookBanner.style.transform = `translateY(${slideY}px) scale(${scale})`;
          hookBanner.style.display = "flex";
        } else {
          hookBanner.style.display = "none";
        }
      }
      const camera = document.getElementById("camera");
      if (!camera) throw new Error("Missing camera root");
      // Expressive continuous breathing + subtle orbital drift so scenes feel alive
      const breathScale =
        state.camera.scale + 0.022 * (0.5 - 0.5 * Math.cos(time * 0.85));
      const minCamX = 900 * (1 - breathScale);
      const minCamY = 1250 * (1 - breathScale);
      const driftX =
        state.camera.x + Math.sin(time * 0.72) * (breathScale > 1.002 ? 7 : 0);
      const driftY =
        state.camera.y + Math.cos(time * 0.54) * (breathScale > 1.002 ? 7 : 0);
      const camX = Math.max(minCamX, Math.min(0, driftX));
      const camY = Math.max(minCamY, Math.min(0, driftY));
      camera.style.transform = `translate(${camX}px,${camY}px) scale(${breathScale})`;

      const nodes = new Map(
        [...document.querySelectorAll<HTMLElement>("[data-object-id]")].map(
          (node) => [node.dataset.objectId ?? "", node],
        ),
      );
      const anyFocused = state.objects.some(
        (object) => object.visible && object.focus > 0.35,
      );
      const spotlight = document.getElementById("spotlight");
      const spotTarget =
        state.objects.find((o) => o.visible && o.focus > 0.35) ??
        state.objects.find((o) => o.visible && o.opacity > 0.4);
      if (spotlight) {
        if (spotTarget) {
          spotlight.style.left = `${spotTarget.box.x + spotTarget.box.width / 2}px`;
          spotlight.style.top = `${spotTarget.box.y + spotTarget.box.height / 2}px`;
          spotlight.style.opacity = spotTarget.focus > 0.35 ? "1" : "0.55";
        } else {
          spotlight.style.opacity = "0";
        }
      }

      const arrivalBoosts = new Map<string, number>();
      for (const connector of state.connectors) {
        if (connector.action === "transfer") {
          const p = (time * 1.45) % 1;
          if (p > 0.84) {
            const impact = Math.sin(((p - 0.84) / 0.16) * Math.PI);
            arrivalBoosts.set(connector.to, Math.max(arrivalBoosts.get(connector.to) ?? 0, impact * 0.045));
          }
        }
      }

      for (const [objIndex, object] of state.objects.entries()) {
        const node = nodes.get(object.id);
        if (!node) continue;
        const settle =
          object.internal?.action === "settle"
            ? Math.sin(object.internal.progress * Math.PI) * 0.032
            : 0;
        const dir = objIndex % 3;
        const invOpacity = 1 - object.opacity;
        const enterX =
          object.actionState === "exiting"
            ? (dir === 1 ? -34 : dir === 2 ? 34 : 0) * invOpacity
            : (dir === 1 ? -46 : dir === 2 ? 46 : 0) * invOpacity;
        const enterY =
          object.actionState === "exiting"
            ? invOpacity * -26
            : (dir === 0 ? 54 : 26) * invOpacity;
        const enterRot =
          object.actionState === "exiting"
            ? invOpacity * (dir === 1 ? -2.2 : 2.2)
            : invOpacity * (dir === 1 ? -2.8 : dir === 2 ? 2.8 : 0);
        const floatY =
          object.visible && object.opacity > 0.8
            ? Math.sin(time * 2.6 + objIndex * 1.15) * 5.8
            : 0;
        const floatRot =
          object.visible && object.opacity > 0.8
            ? Math.sin(time * 1.7 + objIndex * 0.9) * 0.55
            : 0;

        // Horizontal warning shake during fail action (smoothly damped to 0)
        const p = object.actionProgress ?? 0;
        const failShakeX =
          object.actionState === "failing" && p > 0 && p < 1
            ? Math.sin(p * Math.PI * 8) * (1 - p) * 14
            : 0;
        // Scale pop on succeed or warning pulse on expire
        const successPop =
          object.actionState === "succeeding" && p > 0 && p < 1
            ? Math.sin(p * Math.PI) * 0.085
            : 0;
        const expirePulse =
          object.actionState === "expiring"
            ? Math.sin(time * 8.5) * 0.022
            : 0;

        const isFocused = object.focus > 0.35;
        const focusPulse = isFocused ? 1 + Math.sin(time * 4.2) * 0.032 : 1;
        const unfocusedScale = anyFocused && !isFocused ? 0.94 : 1;
        const unfocusedOpacity =
          anyFocused && !isFocused ? object.opacity * 0.62 : object.opacity;
        const springPop =
          object.opacity > 0 && object.opacity < 1
            ? Math.sin(object.opacity * Math.PI) * 0.07
            : 0;
        const arrivalRecoil = arrivalBoosts.get(object.id) ?? 0;
        const scale =
          (object.scale + settle + springPop + successPop + expirePulse + arrivalRecoil) *
          focusPulse *
          unfocusedScale;

        Object.assign(node.style, {
          left: `${object.box.x}px`,
          top: `${object.box.y}px`,
          width: `${object.box.width}px`,
          height: `${object.box.height}px`,
          opacity: object.visible ? String(unfocusedOpacity) : "0",
          filter: anyFocused && !isFocused ? "blur(1px)" : "none",
          transform: `translate(${enterX + failShakeX}px, ${enterY + floatY}px) rotate(${enterRot + floatRot}deg) scale(${scale})`,
        });
        node.dataset.focus = String(object.focus);
        node.dataset.semantic = object.semantic;
        node.dataset.exiting = object.actionState === "exiting" ? "true" : "false";
        node.style.setProperty("--accent", object.accent);
        node.classList.toggle("focused", isFocused);
        node.classList.toggle("failing", object.actionState === "failing");
        node.classList.toggle("succeeding", object.actionState === "succeeding");
        node.classList.toggle("expiring", object.actionState === "expiring");

        for (const inkPath of node.querySelectorAll<SVGGeometryElement>(".illustration .ink, .illustration .accent-line")) {
          if (typeof inkPath.getTotalLength === "function") {
            const len = inkPath.getTotalLength();
            if (len > 0 && object.actionState === "entering") {
              const p = Math.min(1, (object.actionProgress ?? 1) * 1.25);
              inkPath.style.strokeDasharray = String(len);
              inkPath.style.strokeDashoffset = String(len * (1 - p));
            } else {
              inkPath.style.strokeDasharray = "";
              inkPath.style.strokeDashoffset = "";
            }
          }
        }

        const detail = node.querySelector<HTMLElement>(".object-detail");
        if (detail && object.detail !== undefined)
          detail.textContent = object.detail;

        const tableRows = [...node.querySelectorAll<HTMLElement>(".table-row")];
        if (tableRows.length > 0) {
          tableRows.forEach((row, rIdx) => {
            const delay = rIdx * 0.14;
            const t = Math.max(0, Math.min(1, (object.opacity - delay) / Math.max(0.25, 1 - delay)));
            row.style.opacity = String(t);
            row.style.transform = `translateY(${(1 - t) * 10}px)`;
          });
        }

        // Continuous living micro-animations across visible SVGs
        const indicator = node.querySelector<HTMLElement>(".card-indicator");
        if (indicator) {
          const beat = 0.55 + 0.45 * Math.sin(time * 3.6 + object.box.x * 0.02);
          indicator.style.opacity = String(beat);
          indicator.style.transform = `scale(${0.85 + 0.25 * beat})`;
        }

        for (const led of node.querySelectorAll<SVGElement>(".service-light")) {
          const idx = Number(led.dataset.led ?? 0);
          const blink = 0.35 + 0.65 * Math.max(0, Math.sin(time * 5 + idx * 2.1));
          led.style.opacity = String(blink);
        }

        for (const pin of node.querySelectorAll<SVGElement>(".cache-pin")) {
          const idx = Number(pin.dataset.pin ?? 0);
          const shimmer = 0.35 + 0.65 * Math.max(0, Math.sin(time * 6 - idx * 0.9));
          pin.style.opacity = String(shimmer);
        }

        const lbCore = node.querySelector<SVGElement>(".lb-core");
        if (lbCore) {
          const pulse = 1 + Math.sin(time * 4.5) * 0.22;
          lbCore.style.transformBox = "fill-box";
          lbCore.style.transformOrigin = "center";
          lbCore.style.transform = `scale(${pulse})`;
        }

        const tokenSeal = node.querySelector<SVGElement>(".token-seal");
        if (tokenSeal) {
          const gleam = 1 + Math.sin(time * 3.8) * 0.14;
          tokenSeal.style.transformBox = "fill-box";
          tokenSeal.style.transformOrigin = "center";
          tokenSeal.style.transform = `scale(${gleam})`;
        }

        for (const pulseNode of node.querySelectorAll<SVGElement>(".pulse-node")) {
          const ring = 1 + Math.sin(time * 4.2) * 0.18;
          pulseNode.style.transformBox = "fill-box";
          pulseNode.style.transformOrigin = "center";
          pulseNode.style.transform = `scale(${ring})`;
        }

        const cursor = node.querySelector<SVGElement>(".terminal-cursor");
        if (cursor) {
          cursor.style.opacity = Math.sin(time * 6.2) > 0 ? "1" : "0.15";
        }

        const stages = [...node.querySelectorAll<SVGElement>(".pipeline-stage")];
        if (stages.length > 0) {
          const activeStage = Math.floor(time * 2.4) % stages.length;
          stages.forEach((stage, idx) => {
            const boost = idx === activeStage ? 1.22 : 1;
            stage.style.transformBox = "fill-box";
            stage.style.transformOrigin = "center";
            stage.style.transform = `scale(${boost})`;
          });
        }

        const queueDots = [...node.querySelectorAll<SVGElement>(".queue-dot")];
        const internal = object.internal;
        const baseQueueDrift = Math.sin(time * 3.2) * 2.5;
        queueDots.forEach((dot, idx) => {
          const extra =
            internal?.action === "queue-advance" ? internal.progress * 12 : 0;
          const wave = Math.sin(time * 4 - idx * 0.7) * 1.5;
          dot.style.transform = `translate(${extra + baseQueueDrift}px, ${wave}px)`;
        });

        const databaseRow = node.querySelector<SVGElement>(".database-row");
        if (databaseRow) {
          databaseRow.style.opacity =
            internal?.action === "row-insert"
              ? String(internal.progress)
              : String(0.65 + 0.35 * Math.sin(time * 3));
          if (internal?.action === "row-insert") {
            databaseRow.style.transform = `translateY(${(1 - internal.progress) * 8}px)`;
          } else {
            databaseRow.style.transform = "translateY(0px)";
          }
        }

        const shackle = node.querySelector<SVGElement>(".lock-shackle");
        if (shackle) shackle.style.transform = "translateY(0px)";
        for (const line of node.querySelectorAll<HTMLElement>(".code-line"))
          line.classList.remove("highlighted");
        if (
          internal &&
          ["lock", "unlock"].includes(internal.action) &&
          shackle
        ) {
          const direction =
            internal.action === "unlock" ? 1 : 1 - internal.progress;
          shackle.style.transform = `translateY(${-direction * 8}px)`;
        }
        if (internal?.action === "highlight-code") {
          const requested = Number(internal.value);
          const lines = [...node.querySelectorAll<HTMLElement>(".code-line")];
          const selected = Number.isInteger(requested)
            ? lines[Math.max(0, requested - 1)]
            : lines[
                Math.floor(internal.progress * Math.max(0, lines.length - 1))
              ];
          selected?.classList.add("highlighted");
        }
      }
      const svg = document.getElementById("connectors");
      svg?.replaceChildren();
      if (svg) {
        const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
        const marker = document.createElementNS("http://www.w3.org/2000/svg", "marker");
        marker.setAttribute("id", "arrow-head");
        marker.setAttribute("viewBox", "0 0 10 10");
        marker.setAttribute("refX", "7");
        marker.setAttribute("refY", "5");
        marker.setAttribute("markerWidth", "5.5");
        marker.setAttribute("markerHeight", "5.5");
        marker.setAttribute("orient", "auto-start-reverse");
        const arrowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        arrowPath.setAttribute("d", "M 1 1 L 9 5 L 1 9 z");
        arrowPath.setAttribute("fill", "#2878d0");
        marker.append(arrowPath);
        defs.append(marker);
        svg.append(defs);
      }

      const byId = new Map(state.objects.map((object) => [object.id, object]));
      for (const connector of state.connectors) {
        const from = byId.get(connector.from);
        const to = byId.get(connector.to);
        if (
          !from ||
          !to ||
          !svg ||
          !from.visible ||
          !to.visible ||
          from.opacity <= 0.12 ||
          to.opacity <= 0.12
        ) {
          continue;
        }
        const linkOpacity = Math.min(from.opacity, to.opacity);
        const x1 = from.box.x + from.box.width / 2;
        const y1 = from.box.y + from.box.height / 2;
        const x2 = to.box.x + to.box.width / 2;
        const y2 = to.box.y + to.box.height / 2;
        const bend = Math.max(45, Math.abs(x2 - x1) * 0.34);
        const control1X =
          connector.control1?.x ?? x1 + (x2 >= x1 ? bend : -bend);
        const control1Y = connector.control1?.y ?? y1;
        const control2X =
          connector.control2?.x ?? x2 - (x2 >= x1 ? bend : -bend);
        const control2Y = connector.control2?.y ?? y2;
        const d = `M ${x1} ${y1} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${x2} ${y2}`;

        // Translucent structural guide rail
        const basePath = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        basePath.setAttribute("class", "connector-base");
        basePath.setAttribute("d", d);
        basePath.setAttribute("opacity", String(linkOpacity));
        svg.append(basePath);

        const path = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        path.setAttribute("class", `connector ${connector.action}`);
        path.setAttribute("d", d);
        path.setAttribute("opacity", String(linkOpacity));
        path.setAttribute("pathLength", "1");
        if (connector.progress < 1) {
          path.setAttribute("stroke-dasharray", "1");
          path.setAttribute("stroke-dashoffset", String(1 - connector.progress));
        } else {
          path.setAttribute("stroke-dasharray", "0.08 0.045");
          path.setAttribute("stroke-dashoffset", String(-((time * 0.68) % 1)));
          path.setAttribute("marker-end", "url(#arrow-head)");
        }
        svg.append(path);

        if (connector.action === "transfer" && connector.progress >= 1) {
          const flash = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "path",
          );
          flash.setAttribute("class", "connector-flash");
          flash.setAttribute("d", d);
          flash.setAttribute("pathLength", "1");
          flash.setAttribute("stroke-dasharray", "0.14 0.86");
          flash.setAttribute("stroke-dashoffset", String(-((time * 1.45) % 1)));
          flash.setAttribute("opacity", String(linkOpacity * 0.85));
          svg.append(flash);
        }

        if (
          connector.packetProgress !== undefined ||
          connector.action === "transfer" ||
          connector.progress >= 1
        ) {
          const packetOffsets =
            connector.action === "transfer" ? [0, 0.33, 0.66] : [0];
          for (const offset of packetOffsets) {
            const rawP =
              connector.action === "transfer" || connector.progress >= 1
                ? (time * (connector.action === "transfer" ? 1.45 : 0.75) + offset) % 1
                : connector.packetProgress ?? 0;
            const p = Math.max(0, Math.min(1, rawP));
            const inverse = 1 - p;
            const packetX =
              inverse ** 3 * x1 +
              3 * inverse ** 2 * p * control1X +
              3 * inverse * p ** 2 * control2X +
              p ** 3 * x2;
            const packetY =
              inverse ** 3 * y1 +
              3 * inverse ** 2 * p * control1Y +
              3 * inverse * p ** 2 * control2Y +
              p ** 3 * y2;

            const halo = document.createElementNS(
              "http://www.w3.org/2000/svg",
              "circle",
            );
            halo.setAttribute("class", "packet-halo");
            halo.setAttribute("r", connector.action === "transfer" ? "20" : "14");
            halo.setAttribute("cx", String(packetX));
            halo.setAttribute("cy", String(packetY));
            halo.setAttribute("opacity", String(linkOpacity));
            svg.append(halo);

            const packet = document.createElementNS(
              "http://www.w3.org/2000/svg",
              "circle",
            );
            packet.setAttribute("class", "packet");
            packet.setAttribute("r", connector.action === "transfer" ? "10.5" : "7.5");
            packet.setAttribute("cx", String(packetX));
            packet.setAttribute("cy", String(packetY));
            packet.setAttribute("opacity", String(linkOpacity));
            svg.append(packet);
          }
        }
      }
      const captions = document.getElementById("captions");
      if (!captions) throw new Error("Missing captions");
      captions.replaceChildren(
        ...words.map((word) => {
          const span = document.createElement("span");
          span.textContent = word.text;
          if (word.start <= time && word.end > time) span.className = "active";
          return span;
        }),
      );
    },
    { state, words, time, duration },
  );
}

async function inspectFrame(page: Page, expected: FrameState) {
  const result = await page.evaluate(() => {
    const scene = document.getElementById("scene");
    if (!scene) return { errors: ["Missing scene"], actual: [] };
    const area = scene.getBoundingClientRect();
    const errors: string[] = [];
    const all = [...scene.querySelectorAll<HTMLElement>(".object")];
    const visible = all.filter(
      (element) => Number(getComputedStyle(element).opacity) > 0.05,
    );
    const activeVisible = visible.filter(
      (element) => element.dataset.exiting !== "true",
    );
    if (activeVisible.length > 7)
      errors.push("More than seven meaningful objects visible");
    for (const element of visible) {
      const box = element.getBoundingClientRect();
      if (
        Number(element.dataset.focus ?? 0) > 0.35 &&
        (box.left < area.left - 2 ||
          box.top < area.top - 2 ||
          box.right > area.right + 2 ||
          box.bottom > area.bottom + 2)
      )
        errors.push(
          `Focused object ${element.dataset.objectId ?? "unknown"} leaves the camera frame`,
        );
      if (
        element.scrollWidth > element.clientWidth + 2 ||
        element.scrollHeight > element.clientHeight + 2
      )
        errors.push(
          `Object ${element.dataset.objectId ?? "unknown"} content overflows`,
        );
    }
    const captions = document.getElementById("captions");
    if (
      captions &&
      (captions.scrollWidth > captions.clientWidth ||
        captions.scrollHeight > captions.clientHeight)
    )
      errors.push("Caption text overflows safe area");
    return {
      errors,
      actual: all.map((element) => ({
        id: element.dataset.objectId ?? "",
        x: element.offsetLeft,
        y: element.offsetTop,
        width: element.offsetWidth,
        height: element.offsetHeight,
      })),
    };
  });
  const dynamicExpected = expected.objects.map((object) => ({
    id: object.id,
    box: object.box,
  }));
  result.errors.push(...objectGeometryErrors(dynamicExpected, result.actual));
  const screenshot = await page.locator("#scene").screenshot({ type: "png" });
  const stats = await sharp(screenshot).stats();
  const expectedVisible = expected.objects.some(
    (object) => object.visible && object.opacity > 0.05,
  );
  if (expectedVisible && stats.channels.every((channel) => channel.stdev < 0.5))
    result.errors.push("Blank or uniform diagram frame");
  if (result.errors.length)
    throw new Error([...new Set(result.errors)].join("; "));
  return sharp(screenshot).resize(180, 250).removeAlpha().raw().toBuffer();
}

export interface RenderOptions {
  config: Pick<Config, "root">;
  signal: AbortSignal;
  assets?: ValidatedAsset[];
  theme?: VisualThemePreset;
  log?: (message: string) => void;
}
function resolveTheme(plan: ContentPlan, requested?: VisualThemePreset): VisualThemePreset {
  const envTheme = process.env.LOCAL_VISUAL_THEME;
  if (
    envTheme === "whiteboard-editorial" ||
    envTheme === "terminal-dark" ||
    envTheme === "split-comparison"
  ) {
    return envTheme;
  }
  if (requested) return requested;
  if (plan.type === "comparison") return "split-comparison";
  if (plan.type === "scenario") return "terminal-dark";
  return "whiteboard-editorial";
}
export function launchBrowser() {
  const configuredBrowser = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  const systemBrowser = existsSync("/usr/bin/google-chrome")
    ? "/usr/bin/google-chrome"
    : undefined;
  const executablePath = configuredBrowser || systemBrowser;
  return chromium.launch({
    headless: true,
    args: ["--disable-dev-shm-usage", "--disable-background-networking"],
    env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: "/dev/null" },
    ...(executablePath ? { executablePath } : {}),
  });
}

export async function renderVideo(
  _plan: ContentPlan,
  visualPlan: VisualPlan,
  narration: Narration,
  track: CaptionTrack,
  workspace: Workspace,
  options: RenderOptions,
): Promise<RenderedVideo> {
  const { signal, config } = options;
  const activeTheme = resolveTheme(_plan, options.theme);
  const compiled = compileTimeline(visualPlan, track);
  const phrases = captionPhrases(track.words);
  const browser = await launchBrowser();
  const context = await browser.newContext({
    viewport: { width: 1080, height: 1920 },
  });
  await context.route("**/*", (route) => route.abort());
  const page = await context.newPage();
  const abort = () => void browser.close();
  signal.addEventListener("abort", abort, { once: true });
  try {
    await setupPage(page, config, _plan, visualPlan, options.assets ?? [], activeTheme);
    const sampleTimes = [
      0.05,
      ...compiled.actions.flatMap((item) => [
        Math.min(item.end, item.at + 0.12),
        item.end,
      ]),
      ...compiled.camera.flatMap((item) => [item.at, item.end]),
      ...track.beats.flatMap((beat) => [
        Math.min(beat.end, beat.start + 0.12),
        (beat.start + beat.end) / 2,
      ]),
      Math.max(0, narration.duration - 0.05),
    ]
      .map((time) => Math.max(0, Math.min(narration.duration - 0.01, time)))
      .filter((time, index, list) => list.indexOf(time) === index)
      .sort((a, b) => a - b);
    let previous: Buffer | undefined;
    let changed = 0;
    for (const time of sampleTimes) {
      const state = evaluateTimelineAt(visualPlan, compiled, time);
      await setFrame(
        page,
        state,
        captionAt(phrases, time),
        time,
        narration.duration,
      );
      const sample = await inspectFrame(page, state);
      if (previous) {
        let difference = 0;
        for (let index = 0; index < sample.length; index++)
          difference += Math.abs((sample[index] ?? 0) - (previous[index] ?? 0));
        if (difference / sample.length > 0.02) changed++;
      }
      previous = sample;
    }
    if (changed < Math.max(1, Math.floor((track.beats.length - 1) / 2)))
      throw new Error(
        "Continuous visual story does not create enough diagram changes",
      );

    const silent = workspace.file("visuals.mp4");
    const output = workspace.file("final.mp4");
    const encoder = spawn(
      "ffmpeg",
      [
        "-y",
        "-f",
        "image2pipe",
        "-vcodec",
        "png",
        "-framerate",
        "60",
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "60",
        silent,
      ],
      { stdio: ["pipe", "ignore", "pipe"] },
    );
    let stderr = "";
    encoder.stderr.on(
      "data",
      (buffer: Buffer) => (stderr = (stderr + buffer.toString()).slice(-3000)),
    );
    const completion = new Promise<void>((done, reject) => {
      encoder.on("error", reject);
      encoder.on("close", (code) =>
        code === 0
          ? done()
          : reject(new Error(`Frame encoder failed: ${stderr}`)),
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
        await setFrame(
          page,
          evaluateTimelineAt(visualPlan, compiled, time),
          captionAt(phrases, time),
          time,
          narration.duration,
        );
        const buffer = await page.screenshot({ type: "png" });
        if (!encoder.stdin.write(buffer))
          await Promise.race([
            once(encoder.stdin, "drain"),
            completion.then(() => {
              throw new Error("Encoder ended early");
            }),
          ]);
        if (index % 600 === 0)
          options.log?.(`Rendered frame ${index}/${frames}`);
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

    const cueEvents: Array<{ at: number; action: string }> = [];
    for (const item of compiled.actions) {
      if (
        ![
          "create",
          "reveal",
          "transfer",
          "reflow",
          "branch",
          "mutate",
          "row-insert",
          "lock",
          "unlock",
          "fail",
          "expire",
          "succeed",
        ].includes(item.action)
      ) {
        continue;
      }
      const prev = cueEvents.at(-1);
      if (!prev || item.at - prev.at >= 2.2) {
        cueEvents.push({ at: item.at, action: item.action });
      }
      if (cueEvents.length >= 8) break;
    }
    return await mixAudioAndVerify(
      silent,
      output,
      narration,
      config,
      cueEvents,
      sampleTimes.length,
      changed,
      signal,
    );
  } finally {
    signal.removeEventListener("abort", abort);
    await browser.close().catch(() => {});
  }
}

export async function mixAudioAndVerify(
  silent: string,
  output: string,
  narration: Narration,
  config: Pick<Config, "root">,
  cueEvents: Array<{ at: number; action: string }>,
  sampleCount: number,
  changingScenes: number,
  signal: AbortSignal,
): Promise<RenderedVideo> {
    const cueInputs = cueEvents.flatMap(({ at, action }) => {
      const delay = Math.round(at * 1000);
      let synth = `aevalsrc=0.020*(sin(2*PI*420*t)*exp(-48*t)+0.5*sin(2*PI*1250*t)*exp(-65*t)):s=48000:d=0.07,lowpass=f=2200`;
      if (action === "fail" || action === "expire") {
        synth = `aevalsrc=0.032*sin(2*PI*115*t)*exp(-16*t)+0.016*sin(2*PI*82*t)*exp(-12*t):s=48000:d=0.15,lowpass=f=600`;
      } else if (action === "succeed" || action === "unlock") {
        synth = `aevalsrc=0.022*(sin(2*PI*523*t)+0.6*sin(2*PI*784*t))*exp(-14*t):s=48000:d=0.16,lowpass=f=2400`;
      } else if (action === "transfer" || action === "reflow" || action === "branch") {
        synth = `aevalsrc=0.018*sin(2*PI*(180+220*t)*t)*exp(-14*t):s=48000:d=0.14,lowpass=f=1200`;
      }
      return [
        "-f",
        "lavfi",
        "-i",
        `${synth},adelay=${delay}|${delay}`,
      ];
    });
    const cueLabels = cueEvents
      .map((_event, index) => `[${index + 3}:a]`)
      .join("");
    const cueMix = cueEvents.length
      ? `${cueLabels}amix=inputs=${cueEvents.length}:duration=longest:normalize=0[cues];`
      : "anullsrc=r=48000:cl=stereo[cues];";
    await command(
      "ffmpeg",
      [
        "-y",
        "-i",
        silent,
        "-i",
        narration.path,
        "-stream_loop",
        "-1",
        "-i",
        resolve(config.root, "assets/Bgm.m4a"),
        ...cueInputs,
        "-filter_complex",
        `${cueMix}[2:a]volume=0.11,afade=t=in:st=0:d=0.35,afade=t=out:st=${Math.max(0, narration.duration - 0.6)}:d=0.6[music];[music][1:a]sidechaincompress=threshold=0.03:ratio=3.5:attack=15:release=450[ducked];[1:a][ducked][cues]amix=inputs=3:duration=first:normalize=0,alimiter=limit=0.78:level=false,loudnorm=I=-16:TP=-1.5:LRA=11,alimiter=limit=0.70:level=false[mix]`,
        "-map",
        "0:v",
        "-map",
        "[mix]",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-t",
        String(narration.duration),
        "-movflags",
        "+faststart",
        output,
      ],
      signal,
    );
    const mix = await measureMix(output, signal);
    const metadata = await probe(output, signal);
    const video = metadata.streams.find(
      (stream) => stream.codec_type === "video",
    );
    if (
      video?.width !== 1080 ||
      video.height !== 1920 ||
      video.r_frame_rate !== "60/1" ||
      video.codec_name !== "h264" ||
      !metadata.streams.some((stream) => stream.codec_type === "audio") ||
      Math.abs(metadata.format.duration - narration.duration) > 0.1
    )
      throw new Error(
        "Rendered media failed resolution/frame-rate/duration/audio verification",
      );
    return {
      path: output,
      duration: metadata.format.duration,
      width: 1080,
      height: 1920,
      fps: 60,
      grade: Math.min(100, 85 + changingScenes),
      checks: {
        sampledStates: sampleCount,
        changingScenes,
        ...mix,
      },
    };
}

export { resolveTheme, setupPage };

/**
 * Renders 8 evenly spaced keyframes into a 1080x960 contact sheet in ~3s
 * so the LLM visual judge can review and repair before the full 60fps render.
 */
export async function renderPreviewContactSheet(
  content: ContentPlan,
  visualPlan: VisualPlan,
  narration: Narration,
  captions: CaptionTrack,
  workspace: Workspace,
  options: {
    config: Pick<Config, "root">;
    signal: AbortSignal;
    assets?: ValidatedAsset[];
    theme?: VisualThemePreset;
  },
): Promise<string> {
  const { config, signal } = options;
  const theme = resolveTheme(content, options.theme);
  const compiled = compileTimeline(visualPlan, captions);
  const phrases = captionPhrases(captions.words);
  const browser = await launchBrowser();
  const abort = () => void browser.close().catch(() => {});
  signal.addEventListener("abort", abort, { once: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1080, height: 1920 },
    });
    await setupPage(
      page,
      config,
      content,
      visualPlan,
      options.assets ?? [],
      theme,
    );
    const buffers: Buffer[] = [];
    for (let index = 0; index < 8; index++) {
      signal.throwIfAborted();
      const time = ((index + 0.5) / 8) * narration.duration;
      const state = evaluateTimelineAt(visualPlan, compiled, time);
      await setFrame(
        page,
        state,
        captionAt(phrases, time),
        time,
        narration.duration,
      );
      const raw = await page.screenshot({ type: "jpeg", quality: 85 });
      buffers.push(await sharp(raw).resize(270, 480).jpeg().toBuffer());
    }
    const contactSheet = workspace.file("quality-contact-sheet.jpg");
    await sharp({
      create: { width: 1080, height: 960, channels: 3, background: "white" },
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
