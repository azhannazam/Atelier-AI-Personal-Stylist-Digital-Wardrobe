/**
 * Component 5 — Personalisation Engine.
 * Converts explicit and implicit feedback into small weight updates that the
 * compatibility engine reads (StyleContext.preferences). Transparent and reversible:
 * users can reset learned preferences from Settings.
 */

export type FeedbackType = "like" | "dislike" | "save" | "unsave" | "wear" | "replace";

export interface FeedbackInput {
  type: FeedbackType;
  itemIds: string[];
  /** core item ids (top/bottom/shoes/outerwear) — pairs are learned between these */
  coreItemIds?: string[];
  styles?: string[];
  colors?: string[];
  /** for "replace": the removed and the added item */
  removedId?: string;
  addedId?: string;
}

const STEP: Record<FeedbackType, { item: number; pair: number; style: number; color: number }> = {
  like: { item: 0.3, pair: 0.5, style: 0.3, color: 0.15 },
  save: { item: 0.35, pair: 0.6, style: 0.35, color: 0.15 },
  wear: { item: 0.2, pair: 0.3, style: 0.15, color: 0.05 },
  dislike: { item: -0.15, pair: -0.6, style: -0.2, color: -0.1 },
  unsave: { item: -0.1, pair: -0.2, style: -0.1, color: 0 },
  replace: { item: 0, pair: 0, style: 0, color: 0 },
};

export const WEIGHT_LIMIT = 5;

export function pairKey(a: string, b: string) {
  return `pair:${[a, b].sort().join("|")}`;
}

/** Returns key → delta to add to stored weights. */
export function feedbackDeltas(input: FeedbackInput): Record<string, number> {
  const d: Record<string, number> = {};
  const add = (k: string, v: number) => { if (v) d[k] = (d[k] ?? 0) + v; };
  const step = STEP[input.type];
  if (input.type === "replace") {
    const core = input.coreItemIds ?? input.itemIds;
    if (input.removedId) {
      add(`item:${input.removedId}`, -0.05);
      for (const id of core) if (id !== input.removedId) add(pairKey(input.removedId, id), -0.3);
    }
    if (input.addedId) {
      add(`item:${input.addedId}`, 0.1);
      for (const id of core) if (id !== input.addedId && id !== input.removedId) add(pairKey(input.addedId, id), 0.3);
    }
    return d;
  }
  for (const id of input.itemIds) add(`item:${id}`, step.item);
  const core = input.coreItemIds ?? input.itemIds;
  for (let i = 0; i < core.length; i++) for (let j = i + 1; j < core.length; j++) add(pairKey(core[i], core[j]), step.pair);
  for (const s of input.styles ?? []) add(`style:${s}`, step.style);
  for (const c of new Set(input.colors ?? [])) add(`color:${c}`, step.color);
  return d;
}

export function applyDeltas(current: Record<string, number>, deltas: Record<string, number>): Record<string, number> {
  const next = { ...current };
  for (const [k, v] of Object.entries(deltas)) {
    next[k] = Math.max(-WEIGHT_LIMIT, Math.min(WEIGHT_LIMIT, (next[k] ?? 0) + v));
  }
  return next;
}
