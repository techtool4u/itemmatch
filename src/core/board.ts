import type { Board, ItemId, Move, MoveResult, Row, Shelf, SlotRef } from "./types";
import { SLOTS } from "./types";

export function cloneBoard(board: Board): Board {
  return { shelves: board.shelves.map((s) => ({ lock: s.lock, rows: s.rows.map((r) => r.slice()) })) };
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
  return moved;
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
        matched.push(i);
        changed = true;
        board.shelves.forEach((other, j) => {
          if (other.lock > 0) {
            other.lock -= 1;
            if (other.lock === 0) unlocked.push(j);
          }
        });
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
  return !!shelf && isOpen(shelf) && front(shelf)[ref.slot] != null;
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
    front(shelf).forEach((x, slot) => (x === null ? drops : picks).push({ shelf: i, slot }));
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
