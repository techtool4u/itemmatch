import { cloneBoard, emptyRow, front, isOpen, settle } from "./board";
import { shuffle, type Rng } from "./rng";
import type { Board, ItemId, MoveResult } from "./types";

/** Shuffle: mix the goods across the front rows of open shelves. Empty slots stay empty. */
export function shuffleFronts(board: Board, rng: Rng): MoveResult {
  const next = cloneBoard(board);
  const open = next.shelves.filter(isOpen);
  const items = open.flatMap((s) => front(s).filter((x): x is ItemId => x !== null));
  const mixed = shuffle(rng, items);
  let k = 0;
  for (const s of open) s.rows[0] = s.rows[0].map((x) => (x === null ? null : mixed[k++]));
  return { board: next, ...settle(next) };
}

/**
 * Magnet: pull one full set of three off the board. Picks the kind with the
 * most copies on the front rows of open shelves, then takes front copies
 * before reaching into back rows. Counts as a match for chained shelves.
 */
export function magnet(board: Board): MoveResult | null {
  const next = cloneBoard(board);
  const open = next.shelves.map((s, i) => ({ s, i })).filter(({ s }) => isOpen(s));
  const count = new Map<ItemId, { front: number; all: number }>();
  for (const { s } of open)
    s.rows.forEach((row, r) =>
      row.forEach((x) => {
        if (x === null) return;
        const c = count.get(x) ?? { front: 0, all: 0 };
        c.all++;
        if (r === 0) c.front++;
        count.set(x, c);
      }),
    );
  let kind: ItemId | null = null;
  let best = -1;
  for (const [k, c] of count) {
    if (c.all < 3) continue;
    const score = c.front * 100 + c.all;
    if (score > best) {
      best = score;
      kind = k;
    }
  }
  if (!kind) return null;
  let left = 3;
  const maxDepth = Math.max(...open.map(({ s }) => s.rows.length));
  for (let r = 0; r < maxDepth && left > 0; r++)
    for (const { s } of open) {
      const row = s.rows[r];
      if (!row) continue;
      for (let c = 0; c < row.length && left > 0; c++)
        if (row[c] === kind) {
          row[c] = null;
          left--;
        }
    }
  const res = settle(next);
  // The magnet clear is a match too: tick chained shelves once.
  const unlocked = [...res.unlocked];
  next.shelves.forEach((s, j) => {
    if (s.lock > 0) {
      s.lock--;
      if (s.lock === 0) unlocked.push(j);
    }
  });
  const after = settle(next);
  // Rows emptied deep in a shelf (not the front) are removed so they never slide forward blank.
  for (const s of next.shelves) s.rows = s.rows.filter((row, i) => i === 0 || row.some((x) => x !== null));
  if (s0Empty(next)) settle(next);
  return {
    board: next,
    matched: [...res.matched, ...after.matched],
    unlocked: [...unlocked, ...after.unlocked],
    advanced: [...res.advanced, ...after.advanced],
  };
}

function s0Empty(board: Board): boolean {
  return board.shelves.some((s) => s.rows.length > 1 && s.rows[0].every((x) => x === null));
}

export { emptyRow };
