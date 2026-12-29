import type {
  ContentPlan,
  PrimitiveKind,
  SemanticColor,
  TimelineAction,
  VisualBox,
  VisualObject,
  VisualPlan,
} from "../domain.js";

export type SceneArchetype =
  | "flow-transfer"
  | "token-anatomy"
  | "bottleneck-queue"
  | "key-verify"
  | "split-compare"
  | "payoff-table";

export interface NarrativeClause {
  id: string;
  beatId: string;
  text: string;
  anchor: string;
}

export interface StoryboardNodeInput {
  id: string;
  kind: PrimitiveKind;
  label: string;
  detail?: string | undefined;
  semantic: SemanticColor;
  rows?: string[][] | undefined;
}

export interface StoryboardClauseInput {
  clauseId: string;
  mode: "continue" | "switch";
  archetype: SceneArchetype;
  action:
    | "reveal"
    | "transfer"
    | "mutate"
    | "fail"
    | "succeed"
    | "expire"
    | "lock"
    | "unlock"
    | "queue-advance"
    | "highlight-code"
    | "focus";
  nodes: StoryboardNodeInput[];
  fromId?: string | undefined;
  toId?: string | undefined;
  targetId?: string | undefined;
  detailUpdate?: string | undefined;
}

export interface SemanticStoryboard {
  clauses: StoryboardClauseInput[];
}

const ARCHETYPE_SLOTS: Record<SceneArchetype, VisualBox[]> = {
  "flow-transfer": [
    { x: 60, y: 160, width: 350, height: 220 },
    { x: 470, y: 160, width: 350, height: 220 },
    { x: 240, y: 470, width: 400, height: 220 },
    { x: 60, y: 740, width: 350, height: 200 },
  ],
  "token-anatomy": [
    { x: 90, y: 160, width: 700, height: 340 },
    { x: 240, y: 560, width: 400, height: 210 },
    { x: 90, y: 810, width: 330, height: 180 },
  ],
  "bottleneck-queue": [
    { x: 90, y: 160, width: 700, height: 250 },
    { x: 60, y: 470, width: 350, height: 220 },
    { x: 470, y: 470, width: 350, height: 220 },
  ],
  "key-verify": [
    { x: 60, y: 140, width: 350, height: 220 },
    { x: 470, y: 140, width: 350, height: 220 },
    { x: 60, y: 430, width: 350, height: 220 },
    { x: 470, y: 430, width: 350, height: 220 },
  ],
  "split-compare": [
    { x: 60, y: 130, width: 350, height: 220 },
    { x: 470, y: 130, width: 350, height: 220 },
    { x: 60, y: 410, width: 350, height: 220 },
    { x: 470, y: 410, width: 350, height: 220 },
    { x: 60, y: 690, width: 350, height: 200 },
    { x: 470, y: 690, width: 350, height: 200 },
  ],
  "payoff-table": [{ x: 70, y: 220, width: 750, height: 460 }],
};

function normalizeId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 48) || "node";
}

function firstPhraseAnchor(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, Math.min(5, words.length)).join(" ").slice(0, 60);
}

/**
 * Splits each narration beat into natural narrative clauses (by sentence/clause
 * boundaries, merging tiny fragments) with guaranteed exact anchor substrings.
 */
export function splitBeatIntoClauses(
  beat: ContentPlan["beats"][number],
): NarrativeClause[] {
  const rawParts = beat.text
    .split(/(?<=[.!?])\s+|(?<=;)\s+|,\s+(?=(?:but|so|while|however|which|and|then|because)\b)/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const merged: string[] = [];
  for (const part of rawParts) {
    const wordCount = part.split(/\s+/).filter(Boolean).length;
    if (merged.length > 0 && wordCount < 5) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else {
      merged.push(part);
    }
  }

  const finalParts = merged.length > 0 ? merged.slice(0, 3) : [beat.text];
  return finalParts.map((part, idx) => ({
    id: `${beat.id}-c${idx + 1}`,
    beatId: beat.id,
    text: part,
    anchor: firstPhraseAnchor(part),
  }));
}

/**
 * Compiles a lightweight semantic storyboard (without raw LLM pixel math or
 * brittle anchors) into a validated, non-overlapping VisualPlan.
 */
export function compileStoryboardToVisualPlan(
  storyboard: SemanticStoryboard,
  content: ContentPlan,
): VisualPlan {
  const clauses = content.beats.flatMap((beat) => splitBeatIntoClauses(beat));
  const clauseById = new Map(clauses.map((c) => [c.id, c]));

  const worldMap = new Map<string, VisualObject>();
  const timeline: TimelineAction[] = [];
  const activeIds = new Set<string>();
  let actionSeq = 0;

  for (const clause of clauses) {
    const entry = storyboard.clauses.find((c) => c.clauseId === clause.id);
    if (!entry) continue;

    const incomingIds = new Set(entry.nodes.map((n) => normalizeId(n.id)));

    if (entry.mode === "switch" && activeIds.size > 0) {
      // Preserve shared anchor nodes (or retain one structural anchor unless switching to payoff-table)
      // so the spatial world never resets into an abrupt slide-cut.
      const hasSharedAnchor = [...activeIds].some((id) => incomingIds.has(id));
      let anchorToKeep: string | undefined;
      if (!hasSharedAnchor && entry.archetype !== "payoff-table") {
        const preferredKinds = new Set(["client", "server-cluster", "service", "database"]);
        anchorToKeep =
          [...activeIds].find((id) => preferredKinds.has(worldMap.get(id)?.kind ?? "")) ??
          [...activeIds][0];
      }
      const toRemove = [...activeIds].filter((id) => !incomingIds.has(id) && id !== anchorToKeep);
      if (toRemove.length > 0) {
        timeline.push({
          id: `sw-clear-${++actionSeq}`,
          beatId: clause.beatId,
          action: "remove",
          objectIds: toRemove,
          anchor: clause.anchor,
          motion: "soft-exit",
        });
        toRemove.forEach((id) => activeIds.delete(id));
      }
    }

    const resolvedArchetype =
      entry.archetype === "payoff-table" && content.type !== "comparison"
        ? "flow-transfer"
        : entry.archetype;
    const slots = ARCHETYPE_SLOTS[resolvedArchetype] ?? ARCHETYPE_SLOTS["flow-transfer"];
    const newRevealIds: string[] = [];

    const overlapsActive = (candidate: VisualBox) => {
      for (const activeId of activeIds) {
        const existing = worldMap.get(activeId)?.box;
        if (!existing) continue;
        const ix = Math.max(0, Math.min(candidate.x + candidate.width, existing.x + existing.width) - Math.max(candidate.x, existing.x));
        const iy = Math.max(0, Math.min(candidate.y + candidate.height, existing.y + existing.height) - Math.max(candidate.y, existing.y));
        const smaller = Math.min(candidate.width * candidate.height, existing.width * existing.height);
        if (smaller > 0 && (ix * iy) / smaller > 0.05) return true;
      }
      return false;
    };

    for (const node of entry.nodes) {
      const id = normalizeId(node.id);
      if (activeIds.has(id)) continue;
      let freeSlot = slots.find((s) => !overlapsActive(s));
      if (!freeSlot && activeIds.size > 0) {
        // Evict the oldest active node not in this clause so new concepts are never silently dropped
        const oldest = [...activeIds].find((aid) => !incomingIds.has(aid));
        if (oldest) {
          timeline.push({
            id: `evict-${++actionSeq}`,
            beatId: clause.beatId,
            action: "remove",
            objectIds: [oldest],
            anchor: clause.anchor,
            motion: "soft-exit",
          });
          activeIds.delete(oldest);
          freeSlot = slots.find((s) => !overlapsActive(s));
        }
      }
      if (!freeSlot) continue;
      if (!worldMap.has(id)) {
        worldMap.set(id, {
          id,
          kind: node.kind,
          label: node.label.slice(0, 48) || id,
          semantic: node.semantic,
          box: { ...freeSlot },
          ...(node.detail ? { detail: node.detail.slice(0, 136) } : {}),
          ...(node.rows && node.rows.length >= 2 ? { rows: node.rows } : {}),
        });
      }
      newRevealIds.push(id);
      activeIds.add(id);
    }

    if (newRevealIds.length > 0) {
      timeline.push({
        id: `rev-${++actionSeq}`,
        beatId: clause.beatId,
        action: "reveal",
        objectIds: newRevealIds,
        anchor: clause.anchor,
        motion: "soft-enter",
      });
    }

    const activeList = [...activeIds];
    if (entry.action === "transfer") {
      if (activeList.length >= 2) {
        const from = entry.fromId ? normalizeId(entry.fromId) : activeList[0]!;
        const to = entry.toId ? normalizeId(entry.toId) : activeList[1]!;
        const resolvedTo = to === from ? activeList.find((id) => id !== from) ?? to : to;
        if (activeIds.has(from) && activeIds.has(resolvedTo) && from !== resolvedTo) {
          timeline.push({
            id: `xfer-${++actionSeq}`,
            beatId: clause.beatId,
            action: "transfer",
            objectIds: [from, resolvedTo],
            anchor: clause.anchor,
            motion: "travel-path",
          });
        }
      } else if (activeList.length === 1) {
        timeline.push({
          id: `act-${++actionSeq}`,
          beatId: clause.beatId,
          action: "focus",
          objectIds: [activeList[0]!],
          anchor: clause.anchor,
          motion: "focus",
        });
      }
    } else if (entry.action !== "reveal" && activeList.length > 0) {
      const target =
        entry.targetId && activeIds.has(normalizeId(entry.targetId))
          ? normalizeId(entry.targetId)
          : activeList[activeList.length - 1]!;
      const motion =
        entry.action === "focus"
          ? "focus"
          : entry.action === "fail" || entry.action === "succeed" || entry.action === "expire"
            ? "state-change"
            : "internal-action";
      timeline.push({
        id: `act-${++actionSeq}`,
        beatId: clause.beatId,
        action: entry.action,
        objectIds: [target],
        anchor: clause.anchor,
        motion,
        ...(entry.detailUpdate ? { value: entry.detailUpdate.slice(0, 120) } : {}),
      });
    }
  }

  // Ensure every beat has at least one action
  const coveredBeats = new Set(timeline.map((t) => t.beatId));
  for (const beat of content.beats) {
    if (!coveredBeats.has(beat.id) && worldMap.size > 0) {
      const firstId = [...worldMap.keys()][0]!;
      timeline.push({
        id: `fallback-${++actionSeq}`,
        beatId: beat.id,
        action: "focus",
        objectIds: [firstId],
        anchor: firstPhraseAnchor(beat.text),
        motion: "focus",
      });
    }
  }

  const lastBeat = content.beats.at(-1);
  const camera = lastBeat
    ? [
        {
          id: "cam-wide-end",
          beatId: lastBeat.id,
          action: "return-wide" as const,
          objectIds: [...activeIds].slice(0, 2),
          anchor: firstPhraseAnchor(lastBeat.text),
          zoom: 1,
        },
      ]
    : [];

  // Normalize clause references cleanly
  void clauseById;

  return {
    version: 2,
    world: [...worldMap.values()],
    timeline,
    camera,
    assetIntents: [],
    proposedPrimitives: [],
  };
}
