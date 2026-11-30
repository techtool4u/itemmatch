import { GOODS } from "../art/sprites";
import { emptyRow, settle } from "./board";
import { createRng, shuffle, type Rng } from "./rng";
import { solve } from "./solver";
import type { Board, ItemId, Move, Row } from "./types";
import { SLOTS } from "./types";

export interface LevelSpec {
  level: number;
  shelves: number;
  depth: number;
  triples: number;
  kinds: number;
  locked: number;
  lockMatches: number;
  seconds: number;
  hard: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Difficulty curve from the game plan: saw-tooth, every 5th level hard, chains from level 20. */
export function levelSpec(level: number): LevelSpec {
  const L = Math.max(1, Math.floor(level));
  if (L === 1) {
    return { level: 1, shelves: 3, depth: 1, triples: 2, kinds: 2, locked: 0, lockMatches: 0, seconds: 90, hard: false };
  }
  if (L === 2) {
    return { level: 2, shelves: 4, depth: 2, triples: 5, kinds: 4, locked: 0, lockMatches: 0, seconds: 90, hard: false };
  }
  const shelves = clamp(4 + Math.floor((L - 2) / 4) * 2, 4, 12);
  const depth = clamp(2 + Math.floor(L / 6), 2, 4);
  const capacity = shelves * SLOTS * depth;
  const free = Math.max(4, Math.round(capacity * (L < 10 ? 0.22 : 0.16)));
  const triples = Math.floor((capacity - free) / SLOTS);
  const kinds = clamp(Math.ceil(triples * 0.8), 3, GOODS.length);
  const hard = L % 5 === 0;
  const locked = L >= 40 ? 2 : L >= 20 ? 1 : 0;
  const lockMatches = 3 + Math.floor(L / 25);
  const base = clamp(Math.round(triples * 3 * 2.6 + 25), 60, 300);
  const seconds = Math.round(hard ? base * (L % 10 === 0 ? 0.75 : 0.85) : base);
  return { level: L, shelves, depth, triples, kinds, locked, lockMatches, seconds, hard };
}

function layout(spec: LevelSpec, rng: Rng): Board {
  const kinds = shuffle(rng, [...GOODS]).slice(0, spec.kinds);
  const items: ItemId[] = [];
  for (let t = 0; t < spec.triples; t++) {
    const kind = kinds[t % kinds.length];
    items.push(kind, kind, kind);
  }
  const bag = shuffle(rng, items);

  // Every shelf gets `depth` rows, some one shorter for variety.
  const rows: Row[][] = Array.from({ length: spec.shelves }, (_, i) =>
    Array.from({ length: spec.depth > 1 && i % 3 === 2 ? spec.depth - 1 : spec.depth }, emptyRow),
  );
  const slots: { s: number; r: number; c: number }[] = [];
  rows.forEach((shelfRows, s) => shelfRows.forEach((row, r) => row.forEach((_, c) => slots.push({ s, r, c }))));

  // Back rows fill first, so the empty space the player needs sits in the front rows.
  if (bag.length > slots.length) throw new Error("Level overflow");
  const order = [...shuffle(rng, slots.filter((p) => p.r > 0)), ...shuffle(rng, slots.filter((p) => p.r === 0))];
  bag.forEach((item, k) => {
    const p = order[k];
    rows[p.s][p.r][p.c] = item;
  });
  const board: Board = { shelves: rows.map((r) => ({ rows: r, lock: 0 })) };

  // Leave rows with no item at all out, except the front row.
  for (const shelf of board.shelves) {
    shelf.rows = shelf.rows.filter((row, i) => i === 0 || row.some((x) => x !== null));
  }

  if (spec.locked > 0) {
    const candidates = shuffle(rng, board.shelves.map((_, i) => i)).slice(0, spec.locked);
    candidates.forEach((i, n) => (board.shelves[i].lock = spec.lockMatches + n * 2));
  }
  return board;
}

/** No row should start as a ready-made triple, and empty front rows slide forward. */
function hasFreeTriple(board: Board): boolean {
  if (board.shelves.some((s) => s.rows.some((r) => r[0] !== null && r.every((x) => x === r[0])))) return true;
  settle(board);
  return false;
}

export interface Level {
  spec: LevelSpec;
  board: Board;
  /** Number of moves the solver needed, a rough difficulty measure. */
  par: number;
  /** One known way to clear the board, found when the level was built. */
  solution: Move[];
}

/**
 * Build the level for a number. Same number, same layout, for every player.
 * Tries seeds until the solver proves the layout can be cleared.
 */
export function buildLevel(level: number): Level {
  const spec = levelSpec(level);
  for (let attempt = 0; attempt < 400; attempt++) {
    const rng = createRng(level * 7919 + attempt * 104729);
    const board = layout(spec, rng);
    if (hasFreeTriple(board)) continue;
    const path = solve(board, createRng(attempt + 1));
    if (path) return { spec, board, par: path.length, solution: path };
  }
  throw new Error(`Could not build a solvable layout for level ${level}`);
}

