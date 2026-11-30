import type { Board, ItemId, Move, MoveResult, Row, Shelf, SlotRef } from "./types";
import { SLOTS } from "./types";

export function cloneBoard(board: Board): Board {
  return {
    shelves: board.shelves.map((s) => ({
      ...s,
      rows: s.rows.map((r) => r.slice()),
      ...(s.ice ? { ice: s.ice.slice() } : {}),
    })),
  };
}

export function isFrozen(shelf: Shelf, slot: number): boolean {
  return (shelf.ice?.[slot] ?? 0) > 0;
}

export function emptyRow(): Row {
  return Array.from({ length: SLOTS }, () => null);
}

export const isRowEmpty = (row: Row) => row.every((x) => x === null);
export const isOpen = (shelf: Shelf) => shelf.lock <= 0;

export function front(shelf: Shelf): Row {
  return shelf.rows[0] ?? emptyRow();
}

/** Total goods still on the board, in every row. */
export function itemCount(board: Board): number {
  let n = 0;
  for (const s of board.shelves) for (const r of s.rows) for (const x of r) if (x !== null) n++;
  return n;
}

export function isWon(board: Board): boolean {
  return itemCount(board) === 0;
}

function isTriple(row: Row): ItemId | null {
  const a = row[0];
  return a !== null && row.every((x) => x === a) ? a : null;
}

/**
 * Drop empty rows from the front so the next waiting row slides forward.
 * Always keeps at least one (front) row.
 */
function advance(shelf: Shelf): boolean {
  let moved = false;
  while (shelf.rows.length > 1 && isRowEmpty(shelf.rows[0])) {
    shelf.rows.shift();
    moved = true;
  }
  // Ice belongs to the row it was placed on; a new front row arrives unfrozen.
  if (moved) delete shelf.ice;
  return moved;
}

/** Every match anywhere counts toward chained shelves and thaws ice by one. */
function tickObstacles(board: Board, unlocked: number[]): void {
  board.shelves.forEach((other, j) => {
    if (other.lock > 0) {
      other.lock -= 1;
      if (other.lock === 0) unlocked.push(j);
    }
    if (other.ice) {
      other.ice = other.ice.map((n) => Math.max(0, n - 1));
      if (other.ice.every((n) => n === 0)) delete other.ice;
    }
  });
}

/**
 * Clear every open shelf whose front row is a triple, slide rows forward,
 * and count matches toward chained shelves. Repeats until nothing changes,
 * because a row that slides forward can itself be a triple.
 */
export function settle(board: Board): Omit<MoveResult, "board"> {
  const matched: number[] = [];
  const unlocked: number[] = [];
  const advanced: number[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    board.shelves.forEach((shelf, i) => {
      if (!isOpen(shelf)) return;
      if (isTriple(front(shelf))) {
        shelf.rows[0] = emptyRow();
        delete shelf.ice;
        matched.push(i);
        changed = true;
        tickObstacles(board, unlocked);
      }
      if (advance(shelf)) {
        advanced.push(i);
        changed = true;
      }
    });
  }
  return { matched, unlocked, advanced };
}

export function canPick(board: Board, ref: SlotRef): boolean {
  const shelf = board.shelves[ref.shelf];
  return !!shelf && isOpen(shelf) && front(shelf)[ref.slot] != null && !isFrozen(shelf, ref.slot);
}

export function canDrop(board: Board, ref: SlotRef): boolean {
  const shelf = board.shelves[ref.shelf];
  return !!shelf && isOpen(shelf) && ref.slot >= 0 && ref.slot < SLOTS && front(shelf)[ref.slot] === null;
}

export function isLegal(board: Board, move: Move): boolean {
  return canPick(board, move.from) && canDrop(board, move.to);
}

/** Apply a move to a copy of the board. Throws on an illegal move. */
export function applyMove(board: Board, move: Move): MoveResult {
  if (!isLegal(board, move)) throw new Error(`Illegal move ${JSON.stringify(move)}`);
  const next = cloneBoard(board);
  const src = next.shelves[move.from.shelf].rows[0];
  const dst = next.shelves[move.to.shelf].rows[0];
  dst[move.to.slot] = src[move.from.slot];
  src[move.from.slot] = null;
  return { board: next, ...settle(next) };
}

export function legalMoves(board: Board): Move[] {
  const picks: SlotRef[] = [];
  const drops: SlotRef[] = [];
  board.shelves.forEach((shelf, i) => {
    if (!isOpen(shelf)) return;
    front(shelf).forEach((x, slot) => {
      if (x === null) drops.push({ shelf: i, slot });
      else if (!isFrozen(shelf, slot)) picks.push({ shelf: i, slot });
    });
  });
  const moves: Move[] = [];
  for (const from of picks) for (const to of drops) if (from.shelf !== to.shelf) moves.push({ from, to });
  // Moving within one shelf never changes what matches, so it is left out of the search.
  return moves;
}

/** No empty slot on any open shelf means the player cannot move at all. */
export function isStuck(board: Board): boolean {
  return !isWon(board) && !board.shelves.some((s) => isOpen(s) && front(s).some((x) => x === null));
}

/** First empty front slot on a shelf, or -1. Used when the player drops onto a shelf, not a slot. */
export function firstEmptySlot(board: Board, shelf: number): number {
  const s = board.shelves[shelf];
  if (!s || !isOpen(s)) return -1;
  return front(s).findIndex((x) => x === null);
}

/** Conveyor tick: shift the front row of every open conveyor shelf one slot to the right. Ice moves with its good. */
export function rotateConveyors(board: Board): Board | null {
  if (!board.shelves.some((s) => s.conveyor && isOpen(s))) return null;
  const next = cloneBoard(board);
  for (const s of next.shelves) {
    if (!s.conveyor || !isOpen(s)) continue;
    const r = s.rows[0];
    s.rows[0] = [r[r.length - 1], ...r.slice(0, -1)];
    if (s.ice) s.ice = [s.ice[s.ice.length - 1], ...s.ice.slice(0, -1)];
  }
  return next;
}

/** Thaw used when the player matches through a booster, so it counts like a match. */
export function countMatch(board: Board): number[] {
  const unlocked: number[] = [];
  tickObstacles(board, unlocked);
  return unlocked;
}
