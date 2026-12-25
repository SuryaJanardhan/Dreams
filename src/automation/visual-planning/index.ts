import { z } from "zod";
import type {
  ContentPlan,
  MotionPreset,
  PrimitiveKind,
  PrimitiveSpec,
  SemanticColor,
  Task,
  VisualBox,
  VisualPlan,
  TimelineAction,
} from "../domain.js";
import { twice } from "../operations/http.js";
import type { StructuredGenerator } from "../ai/index.js";
import {
  compileStoryboardToVisualPlan,
  splitBeatIntoClauses,
  type SceneArchetype,
  type SemanticStoryboard,
} from "./clause-compiler.js";

const semanticColors = [
  "structure",
  "active",
  "success",
  "warning",
  "failure",
] as const satisfies readonly SemanticColor[];
const primitiveKinds = [
  "label",
  "code-card",
  "table",
  "database",
  "file",
  "queue",
  "service",
  "server",
  "server-cluster",
  "cache",
  "load-balancer",
  "cloud",
  "token",
  "repository",
  "pipeline",
  "container",
  "virtual-machine",
  "terminal",
  "phone",
  "decision",
  "client",
  "browser",
  "api",
  "lock",
  "badge",
  "counter",
  "image",
  "composite",
] as const satisfies readonly PrimitiveKind[];
const operations = [
  "create",
  "reveal",
  "draw",
  "transfer",
  "mutate",
  "compare",
  "annotate",
  "focus",
  "dim",
  "remove",
  "settle",
  "reflow",
  "row-insert",
  "queue-advance",
  "lock",
  "unlock",
  "fail",
  "succeed",
  "highlight-code",
  "expire",
  "branch",
] as const;
const motionPresets = [
  "soft-enter",
  "draw-path",
  "travel-path",
  "state-change",
  "internal-action",
  "rearrange",
  "focus",
  "settle",
  "soft-exit",
] as const satisfies readonly MotionPreset[];
const cameraActions = [
  "frame",
  "pan",
  "push-in",
  "pull-out",
  "follow",
  "return-wide",
] as const;
export function safeVisualIdentifier(value: string): string {
  let result = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!/^[a-z]/.test(result)) result = `item-${result}`;
  if (result.length < 3) result = `${result}-item`;
  return result.slice(0, 51).replace(/-+$/g, "");
}
const identifierSchema = z
  .string()
  .transform(safeVisualIdentifier)
  .pipe(z.string().regex(/^[a-z][a-z0-9-]{1,50}$/));
export function safeVisualBox(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const input = value as Record<string, unknown>;
  const numbers = [input.x, input.y, input.width, input.height].map(Number);
  if (!numbers.every(Number.isFinite)) return value;
  const x = Math.max(0, Math.min(820, Math.round(numbers[0]!)));
  const y = Math.max(0, Math.min(1170, Math.round(numbers[1]!)));
  const width = Math.max(80, Math.min(760, 900 - x, Math.round(numbers[2]!)));
  const height = Math.max(60, Math.min(560, 1250 - y, Math.round(numbers[3]!)));
  return { ...input, x, y, width, height };
}
const boxSchema: z.ZodType<VisualBox> = z.preprocess(
  safeVisualBox,
  z
    .object({
      x: z.number().int().min(0).max(820),
      y: z.number().int().min(0).max(1170),
      width: z.number().int().min(80).max(760),
      height: z.number().int().min(60).max(560),
    })
    .strict()
    .refine((box) => box.x + box.width <= 900, "Object exceeds scene width")
    .refine(
      (box) => box.y + box.height <= 1250,
      "Object exceeds diagram safe area",
    ),
);
export function overlapRatio(first: VisualBox, second: VisualBox) {
  const width = Math.max(
    0,
    Math.min(first.x + first.width, second.x + second.width) -
    Math.max(first.x, second.x),
  );
  const height = Math.max(
    0,
    Math.min(first.y + first.height, second.y + second.height) -
    Math.max(first.y, second.y),
  );
  const smallerArea = Math.min(
    first.width * first.height,
    second.width * second.height,
  );
  return smallerArea === 0 ? 0 : (width * height) / smallerArea;
}
export function resolveOverlaps<T extends { box: VisualBox }>(items: T[]): T[] {
  for (const item of items) {
    item.box.width = Math.max(80, Math.min(760, item.box.width));
    item.box.height = Math.max(60, Math.min(560, item.box.height));
    item.box.x = Math.max(40, Math.min(830 - item.box.width, item.box.x));
    item.box.y = Math.max(70, Math.min(1060 - item.box.height, item.box.y));
  }

  for (let pass = 0; pass < 18; pass++) {
    let hadOverlap = false;
    for (let first = 0; first < items.length; first++) {
      for (let second = first + 1; second < items.length; second++) {
        const a = items[first]!;
        const b = items[second]!;
        const paddedA = {
          x: a.box.x - 10,
          y: a.box.y - 10,
          width: a.box.width + 20,
          height: a.box.height + 20,
        };
        if (overlapRatio(paddedA, b.box) > 0.01) {
          hadOverlap = true;
          const centerAX = a.box.x + a.box.width / 2;
          const centerAY = a.box.y + a.box.height / 2;
          const centerBX = b.box.x + b.box.width / 2;
          const centerBY = b.box.y + b.box.height / 2;
          const dx = centerBX - centerAX;
          const dy = centerBY - centerAY;

          const overlapX =
            Math.min(a.box.x + a.box.width, b.box.x + b.box.width) -
            Math.max(a.box.x, b.box.x);
          const overlapY =
            Math.min(a.box.y + a.box.height, b.box.y + b.box.height) -
            Math.max(a.box.y, b.box.y);

          if (overlapY < overlapX && overlapY > 0) {
            const push = Math.ceil(overlapY / 2) + 12;
            if (dy >= 0) {
              b.box.y += push;
              a.box.y -= push;
            } else {
              a.box.y += push;
              b.box.y -= push;
            }
          } else {
            const push = Math.ceil(overlapX / 2) + 14;
            if (dx >= 0) {
              b.box.x += push;
              a.box.x -= push;
            } else {
              a.box.x += push;
              b.box.x -= push;
            }
          }

          a.box.x = Math.max(40, Math.min(830 - a.box.width, a.box.x));
          a.box.y = Math.max(70, Math.min(1060 - a.box.height, a.box.y));
          b.box.x = Math.max(40, Math.min(830 - b.box.width, b.box.x));
          b.box.y = Math.max(70, Math.min(1060 - b.box.height, b.box.y));
        }
      }
    }
    if (!hadOverlap) break;
  }

  let stillOverlapping = false;
  for (let first = 0; first < items.length; first++) {
    for (let second = first + 1; second < items.length; second++) {
      if (overlapRatio(items[first]!.box, items[second]!.box) > 0.08) {
        stillOverlapping = true;
        break;
      }
    }
    if (stillOverlapping) break;
  }

  if (stillOverlapping && items.length > 1) {
    const regular: T[] = [];
    const tables: T[] = [];
    for (const item of items) {
      if ((item as Record<string, unknown>).kind === "table") {
        tables.push(item);
      } else {
        regular.push(item);
      }
    }

    regular.sort((a, b) => (a.box.y * 1000 + a.box.x) - (b.box.y * 1000 + b.box.x));

    const left: T[] = [];
    const right: T[] = [];
    for (const item of regular) {
      if (left.length <= right.length) {
        left.push(item);
      } else {
        right.push(item);
      }
    }

    const layoutColumn = (colItems: T[], colX: number) => {
      const count = colItems.length;
      if (count === 0) return;
      const gap = 24;
      const availableHeight = 1120 - 90;
      const maxItemH = Math.max(90, Math.floor((availableHeight - (count - 1) * gap) / count));
      colItems.forEach((item, index) => {
        item.box.width = 360;
        item.box.height = Math.min(item.box.height, maxItemH);
        item.box.x = colX;
        item.box.y = 90 + index * (maxItemH + gap);
      });
    };

    layoutColumn(left, 60);
    layoutColumn(right, 480);

    for (const tableItem of tables) {
      tableItem.box.x = 60;
      tableItem.box.width = 780;
      tableItem.box.y = 240;
    }
  }

  return items;
}
const primitiveSpecSchema: z.ZodType<PrimitiveSpec> = z
  .object({
    id: identifierSchema,
    label: z.string().min(1).max(80),
    shapes: z
      .array(
        z
          .object({
            kind: z.enum(["rect", "circle", "line", "path", "text"]),
            x: z.number().min(0).max(100),
            y: z.number().min(0).max(100),
            width: z.number().min(0).max(100).optional(),
            height: z.number().min(0).max(100).optional(),
            text: z.string().max(120).optional(),
            semantic: z.enum(semanticColors),
          })
          .strict(),
      )
      .min(1)
      .max(24),
  })
  .strict();

function validatePrimitiveSpec(spec: PrimitiveSpec) {
  for (const [index, shape] of spec.shapes.entries()) {
    if (
      shape.x + (shape.width ?? 0) > 100 ||
      shape.y + (shape.height ?? 0) > 100
    )
      throw new Error(
        `Primitive ${spec.id} shape ${index} exceeds its view box`,
      );
  }
  return spec;
}
export function parsePrimitiveSpec(value: unknown) {
  return validatePrimitiveSpec(primitiveSpecSchema.parse(value));
}

function normalizedMotion(action: unknown): MotionPreset {
  if (["create", "reveal"].includes(String(action))) return "soft-enter";
  if (action === "draw") return "draw-path";
  if (action === "transfer") return "travel-path";
  if (action === "reflow") return "rearrange";
  if (action === "focus" || action === "dim") return "focus";
  if (action === "settle") return "settle";
  if (action === "remove") return "soft-exit";
  if (
    [
      "row-insert",
      "queue-advance",
      "lock",
      "unlock",
      "highlight-code",
      "expire",
      "branch",
    ].includes(String(action))
  )
    return "internal-action";
  return "state-change";
}
function shortAnchor(value: unknown): unknown {
  if (typeof value !== "string" || value.length <= 60) return value;
  let result = "";
  for (const word of value.trim().split(/\s+/)) {
    const candidate = result ? `${result} ${word}` : word;
    if (candidate.length > 60) break;
    result = candidate;
  }
  return result || value.slice(0, 60).trim();
}
export function normalizeGeneratedVisualPlan(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const root = structuredClone(value) as Record<string, unknown>;
  // Qwen occasionally omits the protocol version on a repair response or
  // serializes it as text. There is only one supported visual-story
  // protocol, so normalize both forms at the provider boundary.
  if (
    root.version === undefined ||
    root.version === null ||
    (typeof root.version === "string" && Number(root.version.trim()) === 2)
  )
    root.version = 2;
  for (const optionalCollection of [
    "camera",
    "assetIntents",
    "proposedPrimitives",
    "timeline",
  ])
    if (root[optionalCollection] === undefined) root[optionalCollection] = [];
  if (Array.isArray(root.assetIntents)) {
    root.assetIntents = root.assetIntents.slice(0, 2);
  }
  const normalizedIntentIds = new Set(
    Array.isArray(root.assetIntents)
      ? root.assetIntents
          .map((item) =>
            item && typeof item === "object" && !Array.isArray(item)
              ? (item as Record<string, unknown>).id
              : undefined,
          )
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      : [],
  );
  if (Array.isArray(root.world)) {
    root.world = root.world.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const obj = { ...(item as Record<string, unknown>) };
      if (
        obj.kind === "image" &&
        (typeof obj.assetId !== "string" || !normalizedIntentIds.has(obj.assetId))
      ) {
        obj.kind = "card";
        delete obj.assetId;
      }
      return obj;
    });
  }
  if (Array.isArray(root.proposedPrimitives)) {
    root.proposedPrimitives = root.proposedPrimitives
      .slice(0, 2)
      .map((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return item;
        const primitive = { ...(item as Record<string, unknown>) };
        if (Array.isArray(primitive.shapes)) {
          primitive.shapes = primitive.shapes.map((shape) => {
            if (!shape || typeof shape !== "object" || Array.isArray(shape))
              return shape;
            const s = { ...(shape as Record<string, unknown>) };
            if (typeof s.text === "string" && s.text.length > 120) {
              s.text = s.text.slice(0, 120);
            }
            return s;
          });
        }
        return primitive;
      });
  }
  if (Array.isArray(root.world)) {
    const primitiveIds = new Set(
      Array.isArray(root.proposedPrimitives)
        ? root.proposedPrimitives
          .filter((item) => item && typeof item === "object")
          .map((item) => (item as Record<string, unknown>).id)
        : [],
    );
    root.world = root.world.slice(0, 18).map((item, itemIndex) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const object = item as Record<string, unknown>;
      let kind = typeof object.kind === "string" ? object.kind.trim().toLowerCase() : "label";
      if (!primitiveKinds.includes(kind as PrimitiveKind))
        kind = "label";
      let rows: string[][] | undefined;
      if (Array.isArray(object.rows)) {
        rows = object.rows.map((row) =>
          (row && typeof row === "object" && !Array.isArray(row)
            ? Object.values(row as Record<string, unknown>).map(String)
            : Array.isArray(row) ? row.map(String) : [String(row)]
          ).map((cell) => cell.trim() || "-"),
        );
      } else if (object.rows && typeof object.rows === "object") {
        rows = Object.values(object.rows as Record<string, unknown>).map(
          (row) =>
            row && typeof row === "object" && !Array.isArray(row)
              ? Object.values(row as Record<string, unknown>).map(String)
              : Array.isArray(row) ? row.map(String) : [String(row)],
        );
      }
      let primitiveId = typeof object.primitiveId === "string" && primitiveIds.has(object.primitiveId)
        ? object.primitiveId
        : undefined;
      if (kind === "composite" && !primitiveId) {
        kind = "label";
      }
      const semantic = semanticColors.includes(object.semantic as SemanticColor)
        ? (object.semantic as SemanticColor)
        : "structure";
      const cleanedObj: Record<string, unknown> = {
        id: typeof object.id === "string" && object.id.trim() ? object.id.trim() : `object-${itemIndex + 1}`,
        kind,
        label: typeof object.label === "string" && object.label.trim() ? object.label.trim().slice(0, 60) : `Item ${itemIndex + 1}`,
        semantic,
        box: safeVisualBox(object.box),
      };
      if (typeof object.detail === "string" && object.detail.trim()) {
        cleanedObj.detail = object.detail.trim().slice(0, 240);
      }
      if (rows && rows.length > 0) {
        cleanedObj.rows = rows.slice(0, 5).map((r) => r.slice(0, 5).map((c) => c.slice(0, 30)));
      }
      if (typeof object.assetId === "string" && object.assetId.trim()) {
        cleanedObj.assetId = object.assetId.trim();
      }
      if (primitiveId) {
        cleanedObj.primitiveId = primitiveId;
      }
      return cleanedObj;
    });
  }
  const worldObjects = Array.isArray(root.world)
    ? (root.world.filter(
      (item) => item && typeof item === "object" && !Array.isArray(item),
    ) as Array<Record<string, unknown>>)
    : [];
  const firstObjId =
    worldObjects[0] && typeof worldObjects[0].id === "string"
      ? safeVisualIdentifier(worldObjects[0].id)
      : "object-1";
  const secondObjId =
    worldObjects[1] && typeof worldObjects[1].id === "string"
      ? safeVisualIdentifier(worldObjects[1].id)
      : firstObjId;

  if (Array.isArray(root.proposedPrimitives)) {
    root.proposedPrimitives = root.proposedPrimitives.map((item, pIndex) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const p = item as Record<string, unknown>;
      const validKinds = ["rect", "circle", "line", "path", "text"] as const;
      const shapes = Array.isArray(p.shapes)
        ? p.shapes.map((s) => {
          if (!s || typeof s !== "object" || Array.isArray(s)) return s;
          const shape = s as Record<string, unknown>;
          const rawKind = String(shape.kind || "").toLowerCase().trim();
          const kind = (validKinds as readonly string[]).includes(rawKind) ? rawKind : "rect";
          const normalizeCoord = (val: unknown, fallback: number) => {
            const n = Number(val);
            if (!Number.isFinite(n)) return fallback;
            if (n > 100) return Math.min(100, Math.round((n / 1000) * 100));
            return Math.max(0, Math.min(100, Math.round(n)));
          };
          const rawX = normalizeCoord(shape.x, 10);
          const rawY = normalizeCoord(shape.y, 10);
          const x = Math.min(80, Math.max(0, rawX));
          const y = Math.min(80, Math.max(0, rawY));
          const width = shape.width !== undefined
            ? Math.max(5, Math.min(100 - x, normalizeCoord(shape.width, 20)))
            : undefined;
          const height = shape.height !== undefined
            ? Math.max(5, Math.min(100 - y, normalizeCoord(shape.height, 20)))
            : undefined;
          return {
            ...shape,
            kind,
            x,
            y,
            ...(width !== undefined ? { width } : {}),
            ...(height !== undefined ? { height } : {}),
            semantic: semanticColors.includes(shape.semantic as SemanticColor)
              ? shape.semantic
              : "structure",
          };
        })
        : [
          {
            kind: "rect",
            x: 10,
            y: 10,
            width: 80,
            height: 80,
            semantic: "structure",
          },
        ];
      return {
        ...p,
        id:
          typeof p.id === "string" && p.id.trim()
            ? safeVisualIdentifier(p.id)
            : `primitive-${pIndex + 1}`,
        label:
          typeof p.label === "string" && p.label.trim()
            ? p.label.slice(0, 80)
            : `Primitive ${pIndex + 1}`,
        shapes,
      };
    });
  }

  if (Array.isArray(root.timeline))
    root.timeline = root.timeline.slice(0, 48).map((entry, index) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return entry;
      const action = entry as Record<string, unknown>;
      let op = String(action.action || "").toLowerCase().trim();
      if (!(operations as readonly string[]).includes(op)) {
        if (
          ["show", "appear", "display", "enter", "intro", "introduce"].includes(
            op,
          )
        )
          op = "reveal";
        else if (
          ["hide", "exit", "disappear", "delete", "clear"].includes(op)
        )
          op = "remove";
        else if (["move", "send", "pass", "transit"].includes(op))
          op = "transfer";
        else if (
          ["change", "update", "modify", "edit", "transform"].includes(op)
        )
          op = "mutate";
        else if (["zoom", "select", "emphasize"].includes(op)) op = "focus";
        else op = index === 0 ? "reveal" : "focus";
      }

      let objectIds: string[] = [];
      if (Array.isArray(action.objectIds)) {
        objectIds = action.objectIds.map(String).filter(Boolean);
      } else if (typeof action.objectId === "string" && action.objectId.trim()) {
        objectIds = [action.objectId.trim()];
      }
      if (objectIds.length === 0 && firstObjId) {
        objectIds = [firstObjId];
      }
      objectIds = objectIds.slice(0, 7);
      if (op === "transfer" && objectIds.length < 2) {
        if (secondObjId && secondObjId !== objectIds[0]) {
          objectIds.push(secondObjId);
        } else {
          op = "mutate";
        }
      }

      if (typeof action.source === "string" && action.source.trim() && !objectIds.includes(action.source.trim())) {
        objectIds.unshift(action.source.trim());
      }
      if (typeof action.destination === "string" && action.destination.trim() && !objectIds.includes(action.destination.trim())) {
        objectIds.push(action.destination.trim());
      }
      objectIds = objectIds.slice(0, 7);
      const rawAnchor = typeof action.anchor === "string" && action.anchor.trim() ? action.anchor : "step";
      const anchor = shortAnchor(rawAnchor) as string;
      const beatId = typeof action.beatId === "string" && action.beatId.trim() ? action.beatId.trim() : "beat-1";
      const motion = motionPresets.includes(action.motion as MotionPreset)
        ? action.motion
        : normalizedMotion(op);
      const cleanedAction: Record<string, unknown> = {
        id:
          typeof action.id === "string" && action.id.trim()
            ? action.id
            : `action-${index + 1}`,
        beatId,
        action: op,
        objectIds,
        anchor,
        motion,
      };
      if (action.value !== undefined) {
        cleanedAction.value =
          typeof action.value === "string"
            ? action.value.slice(0, 120)
            : JSON.stringify(action.value).slice(0, 120);
      }
      if (Array.isArray(action.layout)) {
        cleanedAction.layout = action.layout
          .filter((item) => item && typeof item === "object")
          .slice(0, 7)
          .map((item) => {
            const p = item as Record<string, unknown>;
            const rawId = typeof p.objectId === "string" && p.objectId.trim()
              ? p.objectId.trim()
              : (firstObjId || "item");
            const objectId = safeVisualIdentifier(rawId);
            const b = p.box && typeof p.box === "object"
              ? (p.box as Record<string, unknown>)
              : p;
            const rawX = Number(b.x);
            const rawY = Number(b.y);
            const rawW = Number(b.width);
            const rawH = Number(b.height);
            const x = Math.max(0, Math.min(840, Number.isFinite(rawX) ? rawX : 100));
            const y = Math.max(0, Math.min(1190, Number.isFinite(rawY) ? rawY : 100));
            const width = Math.max(60, Math.min(900 - x, Number.isFinite(rawW) ? rawW : 200));
            const height = Math.max(60, Math.min(1250 - y, Number.isFinite(rawH) ? rawH : 120));
            return {
              objectId,
              box: { x, y, width, height },
            };
          });
      }
      return cleanedAction;
    });
  if (Array.isArray(root.camera))
    root.camera = root.camera.slice(0, 8).map((entry, index) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry))
        return entry;
      const action = entry as Record<string, unknown>;
      let camAction = String(action.action || "").toLowerCase().trim();
      if (!(cameraActions as readonly string[]).includes(camAction)) {
        if (camAction.includes("in") || camAction.includes("zoom"))
          camAction = "push-in";
        else if (camAction.includes("out")) camAction = "pull-out";
        else if (camAction.includes("pan")) camAction = "pan";
        else camAction = "frame";
      }
      let objectIds: string[] = [];
      if (Array.isArray(action.objectIds)) {
        objectIds = action.objectIds.map(String).filter(Boolean);
      } else if (typeof action.objectId === "string" && action.objectId.trim()) {
        objectIds = [action.objectId.trim()];
      }
      if (objectIds.length === 0 && firstObjId) {
        objectIds = [firstObjId];
      }
      objectIds = objectIds.slice(0, 7);
      const rawZoom = Number(action.zoom);
      const zoom = Number.isFinite(rawZoom)
        ? Math.max(1, Math.min(1.15, rawZoom))
        : 1.05;
      const rawAnchor = typeof action.anchor === "string" && action.anchor.trim() ? action.anchor : "step";
      const anchor = shortAnchor(rawAnchor) as string;
      const beatId = typeof action.beatId === "string" && action.beatId.trim() ? action.beatId.trim() : "beat-1";
      return {
        id:
          typeof action.id === "string" && action.id.trim()
            ? action.id
            : `camera-${index + 1}`,
        beatId,
        action: camAction,
        objectIds,
        zoom,
        anchor,
      };
    });
  return root;
}

function openingAnchor(text: string): string {
  return text.trim().split(/\s+/).slice(0, 6).join(" ").slice(0, 60);
}
export function completeVisualPlanActions(
  plan: VisualPlan,
  content: ContentPlan,
): VisualPlan {
  const hasSceneSwitches = plan.timeline.some((a) => a.action === "remove");
  const normalizedWorld = plan.world.map((obj) => {
    if (obj.kind === "table") {
      const vsParts = content.title.split(/\s+(?:vs\.?|versus|compared to)\s+/i);
      const colA = (vsParts[0]?.trim() || "Approach A").slice(0, 22);
      const colB = (vsParts[1]?.trim() || "Approach B").slice(0, 22);
      let normalizedRows = obj.rows ?? [];
      if (
        normalizedRows.length >= 2 &&
        normalizedRows.every((r) => r.length === 2 && r[1]?.includes(","))
      ) {
        normalizedRows = [
          ["Dimension", colA, colB],
          ...normalizedRows.map((r) => {
            const parts = (r[1] ?? "").split(",").map((s) => s.trim());
            return [r[0] ?? "", parts[0] ?? "", parts.slice(1).join(", ")];
          }),
        ];
      }
      const defaultRows =
        normalizedRows.length >= 2
          ? normalizedRows
          : [
              ["Dimension", colA, colB],
              ...content.beats.slice(0, 3).map((b, i) => {
                const words = b.purpose.replace(/^(show|compare|introduce|explain)\s+/i, "").trim();
                return [
                  `Aspect ${i + 1}`,
                  words.slice(0, 24) || "Handled",
                  i === 0 ? "Stateless" : i === 1 ? "Shared / Cached" : "Tradeoff",
                ];
              }),
            ];
      return {
        ...obj,
        rows: defaultRows,
        box: {
          x: 70,
          y: 220,
          width: 750,
          height: Math.min(
            520,
            Math.max(340, defaultRows.length * 95 + 75),
          ),
        },
      };
    }
    const area = obj.box.width * obj.box.height;
    if (area < 18000) {
      const width = Math.max(obj.box.width, 180);
      const height = Math.max(obj.box.height, 120);
      const x = Math.min(obj.box.x, 900 - width);
      const y = Math.min(obj.box.y, 1250 - height);
      return {
        ...obj,
        box: { ...obj.box, x, y, width, height },
      };
    }
    return obj;
  });
  const world = hasSceneSwitches ? normalizedWorld : resolveOverlaps(normalizedWorld);
  const firstObject = world[0]?.id;
  if (!firstObject) return plan;
  const byBeat = new Map<string, typeof plan.timeline>();
  for (const action of plan.timeline) {
    const group = byBeat.get(action.beatId) ?? [];
    group.push(action);
    byBeat.set(action.beatId, group);
  }
  const timeline = content.beats.flatMap((beat, index) => {
    const actions = byBeat.get(beat.id) ?? [];
    if (actions.length) {
      return actions.map((action, actionIndex) => {
        const hasValidAnchor = anchorStart(beat.text, action.anchor) >= 0;
        const anchor =
          actionIndex === 0 || !hasValidAnchor
            ? openingAnchor(beat.text)
            : action.anchor;
        const layout = action.layout
          ? resolveOverlaps(
            action.layout.map((placement) => {
              const area = placement.box.width * placement.box.height;
              if (area < 18000) {
                const width = Math.max(placement.box.width, 180);
                const height = Math.max(placement.box.height, 120);
                const x = Math.min(placement.box.x, 900 - width);
                const y = Math.min(placement.box.y, 1250 - height);
                return {
                  ...placement,
                  box: { ...placement.box, x, y, width, height },
                };
              }
              return placement;
            }),
          )
          : undefined;
        return {
          ...action,
          anchor,
          ...(layout ? { layout } : {}),
        };
      });
    }
    return [
      {
        id: `auto-focus-${beat.id}`,
        beatId: beat.id,
        action: index === 0 ? ("reveal" as const) : ("focus" as const),
        objectIds: [firstObject],
        anchor: openingAnchor(beat.text),
        motion: index === 0 ? ("soft-enter" as const) : ("focus" as const),
      },
    ];
  });
  const visible = new Set<string>();
  const expanded: TimelineAction[] = [];
  const introducing = new Set(["create", "reveal", "draw"]);
  const boxMap = new Map(world.map((obj) => [obj.id, obj.box]));
  const kindMap = new Map(world.map((obj) => [obj.id, obj.kind]));

  const clearCollidingVisible = (
    incomingIds: string[],
    beatId: string,
    anchor: string,
    suffix: string,
  ) => {
    const newIds = incomingIds.filter((id) => !visible.has(id));
    if (newIds.length === 0) return;

    const hasIncomingTable = newIds.some((id) => kindMap.get(id) === "table");
    const colliding = new Set<string>();
    for (const activeId of visible) {
      if (incomingIds.includes(activeId)) continue;
      const activeBox = boxMap.get(activeId);
      if (!activeBox) continue;
      if (hasIncomingTable || kindMap.get(activeId) === "table") {
        colliding.add(activeId);
        continue;
      }
      for (const inId of newIds) {
        const inBox = boxMap.get(inId);
        if (inBox && overlapRatio(activeBox, inBox) > 0.02) {
          colliding.add(activeId);
          break;
        }
      }
    }

    // Also enforce max 7 simultaneously visible objects
    while (visible.size - colliding.size + newIds.length > 7) {
      const oldest = [...visible].find((id) => !colliding.has(id) && !incomingIds.includes(id));
      if (!oldest) break;
      colliding.add(oldest);
    }

    if (colliding.size > 0) {
      const toRemove = [...colliding];
      expanded.push({
        id: `auto-clear-${suffix}`.slice(0, 51),
        beatId,
        action: "remove",
        objectIds: toRemove,
        anchor,
        motion: "soft-exit",
      });
      toRemove.forEach((id) => visible.delete(id));
    }
  };

  for (const action of timeline) {
    const missing = action.objectIds.filter((id) => !visible.has(id));
    if (missing.length) {
      clearCollidingVisible(missing, action.beatId, action.anchor, action.id);
    }
    if (missing.length && !introducing.has(action.action)) {
      for (const id of missing) {
        expanded.push({
          id: `auto-reveal-${id}-${action.id}`,
          beatId: action.beatId,
          action: "reveal",
          objectIds: [id],
          anchor: action.anchor,
          motion: "soft-enter",
        });
        visible.add(id);
      }
    }
    if (action.action === "reflow" && action.layout?.length) {
      const movedIds = new Set(action.layout.map((p) => p.objectId));
      const reflowColliding: string[] = [];
      for (const activeId of visible) {
        if (movedIds.has(activeId)) continue;
        const activeBox = boxMap.get(activeId);
        if (!activeBox) continue;
        if (
          action.layout.some(
            (placement) => overlapRatio(activeBox, placement.box) > 0.02,
          )
        ) {
          reflowColliding.push(activeId);
        }
      }
      if (reflowColliding.length > 0) {
        expanded.push({
          id: `auto-clear-reflow-${action.id}`.slice(0, 51),
          beatId: action.beatId,
          action: "remove",
          objectIds: reflowColliding,
          anchor: action.anchor,
          motion: "soft-exit",
        });
        reflowColliding.forEach((id) => visible.delete(id));
      }
    }
    if (action.action === "remove") {
      const currentlyVisible = action.objectIds.filter((id) => visible.has(id));
      if (currentlyVisible.length === 0) continue;
      expanded.push({ ...action, objectIds: currentlyVisible });
      currentlyVisible.forEach((id) => visible.delete(id));
      continue;
    }
    expanded.push(action);
    for (const placement of action.layout ?? []) {
      boxMap.set(placement.objectId, placement.box);
    }
    if (introducing.has(action.action))
      action.objectIds.forEach((id) => visible.add(id));
  }
  const beatOrder = new Map(
    content.beats.map((beat, index) => [beat.id, index] as const),
  );
  const camera = plan.camera.flatMap((cam) => {
    const beat =
      content.beats.find((b) => b.id === cam.beatId) ?? content.beats[0];
    if (!beat) return [];
    const hasValidAnchor = anchorStart(beat.text, cam.anchor) >= 0;
    const anchor = hasValidAnchor ? cam.anchor : openingAnchor(beat.text);
    const cameraBeatOrder = beatOrder.get(cam.beatId) ?? 0;
    const cameraAnchor = anchorStart(beat.text, anchor);

    const availableAtCam = new Set<string>();
    for (const action of expanded) {
      const actionOrder =
        beatOrder.get(action.beatId) ?? Number.MAX_SAFE_INTEGER;
      const actionBeat = content.beats.find((item) => item.id === action.beatId);
      const actionAnchor = actionBeat
        ? anchorStart(actionBeat.text, action.anchor)
        : Number.MAX_SAFE_INTEGER;
      if (
        actionOrder > cameraBeatOrder ||
        (actionOrder === cameraBeatOrder && actionAnchor > cameraAnchor)
      ) {
        break;
      }
      if (introducing.has(action.action)) {
        action.objectIds.forEach((id) => availableAtCam.add(id));
      }
      if (action.action === "remove") {
        action.objectIds.forEach((id) => availableAtCam.delete(id));
      }
    }

    let objectIds = cam.objectIds.filter((id) => availableAtCam.has(id));
    if (objectIds.length === 0) {
      if (availableAtCam.size > 0) {
        objectIds = [[...availableAtCam][0]!];
      } else {
        const introAction = expanded.find(
          (a) =>
            a.beatId === cam.beatId &&
            introducing.has(a.action) &&
            cam.objectIds.some((id) => a.objectIds.includes(id)),
        );
        if (introAction) {
          const validIds = cam.objectIds.filter((id) =>
            introAction.objectIds.includes(id),
          );
          if (validIds.length > 0) {
            return [{ ...cam, beatId: beat.id, anchor: introAction.anchor, objectIds: validIds }];
          }
        }
        const anyIntroAction = expanded.find(
          (a) => a.beatId === cam.beatId && introducing.has(a.action),
        );
        if (anyIntroAction && anyIntroAction.objectIds.length > 0) {
          return [
            {
              ...cam,
              beatId: beat.id,
              anchor: anyIntroAction.anchor,
              objectIds: [anyIntroAction.objectIds[0]!],
            },
          ];
        }
        return [];
      }
    }
    return [{ ...cam, beatId: beat.id, anchor, objectIds }];
  });
  const lastBeat = content.beats.at(-1);
  if (lastBeat && camera.length > 0) {
    let lastCamIndex = -1;
    for (let i = camera.length - 1; i >= 0; i--) {
      if (camera[i]?.beatId === lastBeat.id) {
        lastCamIndex = i;
        break;
      }
    }
    if (lastCamIndex >= 0) {
      camera[lastCamIndex] = {
        ...camera[lastCamIndex]!,
        action: "return-wide",
        zoom: 1,
      };
    } else {
      camera.push({
        id: `auto-wide-${lastBeat.id}`,
        beatId: lastBeat.id,
        action: "return-wide",
        objectIds: [],
        anchor: openingAnchor(lastBeat.text),
        zoom: 1,
      });
    }
  }
  return { ...plan, world, timeline: expanded, camera };
}

const rawVisualPlanSchema = z
  .object({
    // The protocol has only one supported version. Provider repair responses
    // sometimes omit or stringify it, so canonicalize at schema parsing.
    version: z.preprocess(() => 2, z.literal(2)),
    world: z
      .array(
        z
          .object({
            id: identifierSchema,
            kind: z.string().transform((value): PrimitiveKind => {
              const normalized = value.trim().toLowerCase();
              return primitiveKinds.includes(normalized as PrimitiveKind)
                ? (normalized as PrimitiveKind)
                : "label";
            }),
            label: z.string().min(1).max(60),
            semantic: z.enum(semanticColors),
            box: boxSchema,
            detail: z.string().max(240).optional(),
            rows: z
              .array(z.array(z.string().min(1).max(30)).min(1).max(5))
              .max(5)
              .optional(),
            assetId: identifierSchema.optional(),
            primitiveId: identifierSchema.optional(),
          })
          .strict(),
      )
      .min(2)
      .max(18),
    timeline: z
      .array(
        z
          .object({
            id: identifierSchema,
            beatId: identifierSchema,
            action: z.enum(operations),
            objectIds: z.array(identifierSchema).min(1).max(7),
            anchor: z.string().min(1).max(60),
            value: z.string().max(120).optional(),
            motion: z.enum(motionPresets),
            layout: z
              .array(
                z
                  .object({
                    objectId: identifierSchema,
                    box: boxSchema,
                  })
                  .strict(),
              )
              .min(1)
              .max(7)
              .optional(),
          })
          .strict(),
      )
      .min(0)
      .max(48),
    camera: z
      .array(
        z
          .object({
            id: identifierSchema,
            beatId: identifierSchema,
            action: z.enum(cameraActions),
            objectIds: z.array(identifierSchema).min(1).max(7),
            anchor: z.string().min(1).max(60),
            zoom: z.number().min(1).max(1.15),
          })
          .strict(),
      )
      .max(8),
    assetIntents: z
      .array(
        z
          .object({
            id: identifierSchema,
            query: z.string().min(3).max(180),
            purpose: z.string().min(5).max(240),
            requiredFeatures: z.array(z.string().min(2).max(100)).min(1).max(6),
            sourcePreference: z.literal("official-first"),
          })
          .strict(),
      )
      .max(2),
    proposedPrimitives: z.array(primitiveSpecSchema).max(2),
  })
  .strict();
export const visualPlanSchema: z.ZodType<VisualPlan> = z.preprocess(
  normalizeGeneratedVisualPlan,
  rawVisualPlanSchema,
);

export interface CompositionMetrics {
  occupancyRatio: number;
  maxOverlapRatio: number;
  minObjectArea: number;
  maxLabelLength: number;
  maxDetailLength: number;
  score: number;
}

export function measureCompositionScore(plan: VisualPlan): CompositionMetrics {
  const sceneArea = 900 * 1250;
  if (!plan.world || plan.world.length === 0) {
    return {
      occupancyRatio: 0,
      maxOverlapRatio: 0,
      minObjectArea: 0,
      maxLabelLength: 0,
      maxDetailLength: 0,
      score: 0,
    };
  }

  let totalArea = 0;
  let minArea = Infinity;
  let maxLabelLength = 0;
  let maxDetailLength = 0;

  for (const obj of plan.world) {
    const area = obj.box.width * obj.box.height;
    totalArea += area;
    if (area < minArea) minArea = area;
    if (obj.label.length > maxLabelLength) maxLabelLength = obj.label.length;
    if (obj.detail && obj.detail.length > maxDetailLength) {
      maxDetailLength = obj.detail.length;
    }
  }

  let maxOverlap = 0;
  for (let first = 0; first < plan.world.length; first++) {
    for (let second = first + 1; second < plan.world.length; second++) {
      const a = plan.world[first];
      const b = plan.world[second];
      if (a && b) {
        const ratio = overlapRatio(a.box, b.box);
        if (ratio > maxOverlap) maxOverlap = ratio;
      }
    }
  }

  const occupancyRatio = Math.min(
    1,
    Math.round((totalArea / sceneArea) * 1000) / 1000,
  );

  let score = 100;
  if (occupancyRatio < 0.15)
    score -= Math.min(40, Math.round((0.15 - occupancyRatio) * 200));
  if (maxLabelLength > 50) score -= Math.min(20, (maxLabelLength - 50) * 2);
  if (maxDetailLength > 140)
    score -= Math.min(15, Math.round((maxDetailLength - 140) / 5));
  if (maxOverlap > 0.12)
    score -= Math.min(25, Math.round((maxOverlap - 0.12) * 100));
  if (minArea < 15000)
    score -= Math.min(15, Math.round((15000 - minArea) / 1000));

  return {
    occupancyRatio,
    maxOverlapRatio: Math.round(maxOverlap * 1000) / 1000,
    minObjectArea: minArea === Infinity ? 0 : minArea,
    maxLabelLength,
    maxDetailLength,
    score: Math.max(0, Math.min(100, score)),
  };
}

function words(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}
function anchorStart(text: string, anchor: string) {
  const source = words(text);
  const target = words(anchor);
  for (let index = 0; index <= source.length - target.length; index++)
    if (target.every((word, offset) => source[index + offset] === word))
      return index;
  return -1;
}

export function validateVisualPlan(plan: VisualPlan, content: ContentPlan) {
  const errors: string[] = [];
  for (const primitive of plan.proposedPrimitives)
    try {
      validatePrimitiveSpec(primitive);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  const objects = new Map(plan.world.map((object) => [object.id, object]));
  if (objects.size !== plan.world.length)
    errors.push("Object IDs must be unique");
  const actionIds = new Set(plan.timeline.map((action) => action.id));
  if (actionIds.size !== plan.timeline.length)
    errors.push("Timeline action IDs must be unique");
  const intents = new Set(plan.assetIntents.map((intent) => intent.id));
  const primitives = new Set(plan.proposedPrimitives.map((item) => item.id));
  for (const object of plan.world) {
    if (object.label.length > 50)
      errors.push(`Object ${object.id} label exceeds 50 characters`);
    if (object.detail && object.detail.length > 140)
      errors.push(`Object ${object.id} detail exceeds 140 characters`);
    if (
      object.kind === "image" &&
      (!object.assetId || !intents.has(object.assetId))
    )
      errors.push(`Image ${object.id} has no matching asset intent`);
    if (
      object.kind === "composite" &&
      (!object.primitiveId || !primitives.has(object.primitiveId))
    )
      errors.push(`Composite ${object.id} has no proposed primitive`);
  }
  const beatOrder = new Map(
    content.beats.map((beat, index) => [beat.id, index] as const),
  );
  const seenBeats = new Set<string>();
  const firstAction = new Set<string>();
  const visible = new Set<string>();
  const boxes = new Map(plan.world.map((object) => [object.id, object.box]));
  let previousBeat = -1;
  const introducing = new Set(["create", "reveal", "draw"]);
  for (const action of plan.timeline) {
    const order = beatOrder.get(action.beatId);
    const beat = content.beats.find((item) => item.id === action.beatId);
    if (order === undefined || !beat) {
      errors.push(`Unknown content beat ${action.beatId}`);
      continue;
    }
    if (order < previousBeat)
      errors.push("Timeline actions must follow content beat order");
    previousBeat = Math.max(previousBeat, order);
    seenBeats.add(action.beatId);
    const start = anchorStart(beat.text, action.anchor);
    if (start < 0)
      errors.push(
        `Anchor ${JSON.stringify(action.anchor)} is absent from beat ${action.beatId}`,
      );
    if (!firstAction.has(action.beatId)) {
      firstAction.add(action.beatId);
      if (start > 5)
        errors.push(
          `Beat ${action.beatId} begins too long before its first motion`,
        );
    }
    for (const id of action.objectIds) {
      if (!objects.has(id))
        errors.push(`Timeline references unknown object ${id}`);
      else if (!visible.has(id) && !introducing.has(action.action))
        errors.push(`Action ${action.id} uses ${id} before it is introduced`);
    }
    if (action.action === "transfer" && action.objectIds.length < 2)
      errors.push(`Transfer ${action.id} requires source and destination`);
    if (action.action === "reflow" && !action.layout)
      errors.push(`Reflow ${action.id} requires a destination layout`);
    for (const placement of action.layout ?? []) {
      if (!action.objectIds.includes(placement.objectId))
        errors.push(`Reflow ${action.id} moves an undeclared object`);
      boxes.set(placement.objectId, placement.box);
    }
    if (introducing.has(action.action))
      action.objectIds.forEach((id) => visible.add(id));
    if (action.action === "remove")
      action.objectIds.forEach((id) => visible.delete(id));
    if (visible.size > 7)
      errors.push(`Action ${action.id} leaves more than seven objects visible`);
    const active = [...visible].flatMap((id) => {
      const box = boxes.get(id);
      return box ? [{ id, box }] : [];
    });
    const totalActiveArea = active.reduce(
      (sum, item) => sum + item.box.width * item.box.height,
      0,
    );
    if (active.length > 0 && totalActiveArea < 15000)
      errors.push(
        `Action ${action.id} leaves visual diagram too sparse (${totalActiveArea}px² area)`,
      );
    for (let first = 0; first < active.length; first++)
      for (let second = first + 1; second < active.length; second++) {
        const a = active[first];
        const b = active[second];
        if (a && b && overlapRatio(a.box, b.box) > 0.12)
          errors.push(`Visible objects ${a.id} and ${b.id} overlap`);
      }
  }
  for (const beat of content.beats)
    if (!seenBeats.has(beat.id))
      errors.push(`Content beat ${beat.id} has no visual action`);
  if (visible.size === 0)
    errors.push("Continuous visual story cannot leave the diagram empty");
  for (const camera of plan.camera) {
    const beat = content.beats.find((item) => item.id === camera.beatId);
    if (!beat)
      errors.push(`Camera action references unknown beat ${camera.beatId}`);
    else if (anchorStart(beat.text, camera.anchor) < 0)
      errors.push(`Camera anchor ${JSON.stringify(camera.anchor)} is absent`);
    const cameraBeatOrder = beatOrder.get(camera.beatId) ?? -1;
    const cameraAnchor = beat ? anchorStart(beat.text, camera.anchor) : -1;
    for (const id of camera.objectIds) {
      if (!objects.has(id)) {
        errors.push(`Camera references unknown object ${id}`);
        continue;
      }
      let available = false;
      for (const action of plan.timeline) {
        const actionOrder =
          beatOrder.get(action.beatId) ?? Number.MAX_SAFE_INTEGER;
        const actionBeat = content.beats.find(
          (item) => item.id === action.beatId,
        );
        const actionAnchor = actionBeat
          ? anchorStart(actionBeat.text, action.anchor)
          : Number.MAX_SAFE_INTEGER;
        if (
          actionOrder > cameraBeatOrder ||
          (actionOrder === cameraBeatOrder && actionAnchor > cameraAnchor)
        )
          break;
        if (action.objectIds.includes(id) && introducing.has(action.action))
          available = true;
        if (action.objectIds.includes(id) && action.action === "remove")
          available = false;
      }
      if (!available)
        errors.push(
          `Camera action ${camera.id} frames ${id} before it is visible`,
        );
    }
  }
  if (errors.length) throw new Error(errors.slice(0, 12).join("; "));
  return plan;
}

export function visualContentBrief(content: ContentPlan) {
  return {
    type: content.type,
    title: content.title,
    narration: content.narration,
    beats: content.beats,
  };
}

const sceneArchetypes = [
  "flow-transfer",
  "token-anatomy",
  "bottleneck-queue",
  "key-verify",
  "split-compare",
  "payoff-table",
] as const satisfies readonly SceneArchetype[];

const storyboardActions = [
  "reveal",
  "transfer",
  "mutate",
  "fail",
  "succeed",
  "expire",
  "lock",
  "unlock",
  "queue-advance",
  "highlight-code",
  "focus",
] as const;

const clauseStoryboardSchema = z.object({
  clauses: z
    .array(
      z.object({
        clauseId: z.string().min(1),
        mode: z
          .string()
          .transform((v) =>
            v.trim().toLowerCase().startsWith("sw") ? ("switch" as const) : ("continue" as const),
          ),
        archetype: z
          .string()
          .transform((v): SceneArchetype => {
            const norm = v.trim().toLowerCase();
            return sceneArchetypes.includes(norm as SceneArchetype)
              ? (norm as SceneArchetype)
              : "flow-transfer";
          }),
        action: z
          .string()
          .transform((v) => {
            const norm = v.trim().toLowerCase();
            return storyboardActions.includes(norm as (typeof storyboardActions)[number])
              ? (norm as (typeof storyboardActions)[number])
              : "focus";
          }),
        nodes: z
          .array(
            z.object({
              id: z.string().min(1),
              kind: z
                .string()
                .default("service")
                .transform((v): PrimitiveKind => {
                  const norm = v.trim().toLowerCase();
                  return primitiveKinds.includes(norm as PrimitiveKind)
                    ? (norm as PrimitiveKind)
                    : "service";
                }),
              label: z.string().min(1),
              detail: z.string().optional(),
              semantic: z
                .string()
                .default("active")
                .transform((v): SemanticColor => {
                  const norm = v.trim().toLowerCase();
                  return semanticColors.includes(norm as SemanticColor)
                    ? (norm as SemanticColor)
                    : "active";
                }),
              rows: z.array(z.array(z.string())).optional(),
            }),
          )
          .max(6)
          .default([]),
        fromId: z.string().optional(),
        toId: z.string().optional(),
        targetId: z.string().optional(),
        detailUpdate: z.string().optional(),
      }),
    )
    .min(1),
});

export function createVisualPlan(groq: StructuredGenerator) {
  return (
    task: Task,
    content: ContentPlan,
    promotedPrimitives: PrimitiveSpec[] = [],
  ) =>
    twice(async (_attempt, error) => {
      void promotedPrimitives;
      const clauses = content.beats.flatMap((beat) => splitBeatIntoClauses(beat));
      const creativeGuidance = process.env.LOCAL_CREATIVE_DIRECTION?.trim()
        ? `Creative Director guidance: ${process.env.LOCAL_CREATIVE_DIRECTION}.`
        : "";
      const storyboard: SemanticStoryboard = await groq.generate(
        `Act as a senior motion director storyboarding a vertical technical explainer reel. Topic: ${JSON.stringify(task.idea)}. Title: ${JSON.stringify(content.title)}. ${creativeGuidance}
Below are the ordered spoken narrative clauses. For EACH clause, decide the best visual storytelling move — do NOT just keep the same 4 boxes on screen the whole video!
Clauses: ${JSON.stringify(clauses.map((c) => ({ clauseId: c.id, beatId: c.beatId, spoken: c.text })))}

Return JSON:
{
  "clauses": [
    {
      "clauseId": "exact clauseId from input",
      "mode": "continue" | "switch",
      "archetype": "flow-transfer" | "token-anatomy" | "bottleneck-queue" | "key-verify" | "split-compare" | "payoff-table",
      "action": "reveal" | "transfer" | "mutate" | "fail" | "succeed" | "expire" | "lock" | "unlock" | "queue-advance" | "highlight-code" | "focus",
      "nodes": [{ "id": "kebab-case-id", "kind": "${primitiveKinds.join(" | ")}", "label": "Short Label", "detail": "optional 2-5 word detail or code lines", "semantic": "${semanticColors.join(" | ")}", "rows": [["Col1","Col2","Col3"]] }],
      "fromId": "optional source node id for transfer",
      "toId": "optional target node id for transfer",
      "targetId": "optional node id for action",
      "detailUpdate": "optional updated detail text on mutate"
    }
  ]
}

Storytelling rules:
1. Use "continue" by default to evolve the current causal flow smoothly. Reuse the exact same node "id" (e.g. "user-client") across clauses whenever the same entity stays relevant so it persists without jumping.
2. Use "switch" sparingly (at most 1 to 2 times in the entire video) and ALWAYS include at least one shared anchor node "id" from the previous clause so the viewer keeps spatial continuity:
   - ONLY use "token-anatomy" ("code-card") when the topic is literally about token/code/payload syntax (e.g. JWT, JSON, SQL). NEVER inject raw code syntax into infrastructure or cluster architecture topics (e.g. Kubernetes, networking, databases).
   - Explaining overload / bottleneck / scaling limit -> switch to "bottleneck-queue" with a "queue" + "database" + action "fail" or "queue-advance"!
   - Explaining signature verification / shared secret -> switch to "key-verify" with a "lock" + "server-cluster" + action "lock" / "succeed"!
   - ONLY use "payoff-table" ("table") for explicit A-vs-B comparison topics; for single-system architecture explainers, conclude on the live system diagram ("flow-transfer" or "key-verify") instead of replacing the world with a table!
3. Never drop the canvas down to a single isolated icon; keep at least 2 connected system nodes visible per beat. Keep node labels crisp (1-3 words) and use distinct kinds (token, queue, lock, code-card, database, server-cluster, client, table) so every scene visually embodies the spoken words. ${error ? `Fix: ${error}` : ""}`,
        clauseStoryboardSchema,
      );
      const compiledPlan = compileStoryboardToVisualPlan(storyboard, content);
      return validateVisualPlan(
        completeVisualPlanActions(compiledPlan, content),
        content,
      );
    });
}

export async function repairVisualPlan(
  groq: StructuredGenerator,
  content: ContentPlan,
  rejected: VisualPlan,
  feedback: string,
  targets?: { beatIds: string[]; objectIds: string[] },
) {
  const repaired = await groq.generate(
    `Act as a senior animation director repairing a specific visual defect in one continuous technical reel. Spoken content brief: ${JSON.stringify(visualContentBrief(content))}. Current story: ${JSON.stringify(rejected)}. Frame-review defects: ${JSON.stringify(feedback)}. Allowed repair targets: ${JSON.stringify(targets ?? "the smallest unit necessary")}.
Return the complete corrected VisualStory JSON. Improve the visual explanation and motion choreography, not just the schema. Make the causal action obvious, preserve object identity and spatial continuity, and let each changed motion settle cleanly into the next beat. Favor fewer, larger, readable movements. Do not add decoration to compensate for unclear logic. Preserve valid object IDs, asset intents and primitive specifications. Change only listed beats and objects when targets are supplied. Never reset the scene, teleport objects, or add executable code.`,
    visualPlanSchema,
  );
  const completed = completeVisualPlanActions(repaired, content);
  assertRepairScope(rejected, completed, targets);
  return validateVisualPlan(completed, content);
}

export function assertRepairScope(
  rejected: VisualPlan,
  repaired: VisualPlan,
  targets?: { beatIds: string[]; objectIds: string[] },
) {
  if (
    JSON.stringify(rejected.assetIntents) !==
    JSON.stringify(repaired.assetIntents) ||
    JSON.stringify(rejected.proposedPrimitives) !==
    JSON.stringify(repaired.proposedPrimitives)
  )
    throw new Error(
      "Visual quality repair cannot change validated assets or primitive specifications",
    );
  if (!targets) return;
  const beatIds = new Set(targets.beatIds);
  const objectIds = new Set(targets.objectIds);
  const changedOutsideScope = <T extends { id: string }>(
    previous: T[],
    next: T[],
    allowed: (item: T) => boolean,
    label: string,
  ) => {
    const nextById = new Map(next.map((item) => [item.id, item]));
    for (const item of previous) {
      const replacement = nextById.get(item.id);
      if (!replacement) {
        if (!allowed(item))
          throw new Error(`Repair removed unaffected ${label} ${item.id}`);
        continue;
      }
      if (
        !allowed(item) &&
        JSON.stringify(item) !== JSON.stringify(replacement)
      )
        throw new Error(`Repair changed unaffected ${label} ${item.id}`);
    }
    const previousIds = new Set(previous.map((item) => item.id));
    for (const item of next)
      if (!previousIds.has(item.id) && !allowed(item))
        throw new Error(`Repair added out-of-scope ${label} ${item.id}`);
  };
  changedOutsideScope(
    rejected.world,
    repaired.world,
    (object) => objectIds.has(object.id),
    "object",
  );
  changedOutsideScope(
    rejected.timeline,
    repaired.timeline,
    (action) =>
      action.id.startsWith("auto-") ||
      beatIds.has(action.beatId) ||
      action.objectIds.some((id) => objectIds.has(id)),
    "timeline action",
  );
  changedOutsideScope(
    rejected.camera,
    repaired.camera,
    (action) =>
      beatIds.has(action.beatId) ||
      action.objectIds.some((id) => objectIds.has(id)),
    "camera action",
  );
}
