import { applyMove, front, isOpen, isWon, legalMoves } from "./board";
import type { Rng } from "./rng";
import type { Board, Move } from "./types";

/**
 * Score a move for the greedy solver and the Hint booster.
 * Higher is better. Completing a triple beats everything; revealing the
 * next row and building pairs come next; breaking a pair is discouraged.
 */
export function scoreMove(board: Board, move: Move): number {
  const src = board.shelves[move.from.shelf];
  const dst = board.shelves[move.to.shelf];
  const item = front(src)[move.from.slot];
  const dstRow = front(dst);
  const srcRow = front(src);
  const sameInDst = dstRow.filter((x) => x === item).length;
  const sameInSrc = srcRow.filter((x) => x === item).length - 1;
  const srcLeft = srcRow.filter((x) => x !== null).length - 1;

  let score = 0;
  if (sameInDst === 2) score += 100;
  else if (sameInDst === 1 && dstRow.filter((x) => x === null).length >= 1) score += 25;
  else if (sameInDst === 0 && dstRow.every((x) => x === null || x === item)) score += 5;
  if (srcLeft === 0 && src.rows.length > 1) score += 40;
  if (srcLeft === 0) score += 8;
  if (sameInSrc === 1) score -= 30;
  // Dropping a stranger next to an existing pair blocks that pair.
  if (sameInDst === 0 && dstRow.some((x, i) => x !== null && dstRow.some((y, j) => j !== i && y === x))) score -= 20;
  return score;
}

/** Best move by score, or null when there is none. Used for the Hint booster. */
export function bestMove(board: Board): Move | null {
  let best: Move | null = null;
  let bestScore = -Infinity;
  for (const m of legalMoves(board)) {
    const s = scoreMove(board, m);
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return best;
}

/**
 * Greedy solver with random tie-breaking. Returns the moves of the first
 * attempt that clears the board, or null if every attempt gets stuck.
 * A level is only shipped if this finds a solution, so every level is winnable.
 */
export function solve(board: Board, rng: Rng, attempts = 12, maxSteps = 600): Move[] | null {
  for (let a = 0; a < attempts; a++) {
    let b = board;
    const path: Move[] = [];
    let last: Move | null = null;
    for (let step = 0; step < maxSteps; step++) {
      if (isWon(b)) return path;
      const moves = legalMoves(b);
      if (moves.length === 0) break;
      let pick: Move | null = null;
      let pickScore = -Infinity;
      for (const m of moves) {
        let s = scoreMove(b, m) + rng() * (a === 0 ? 1 : 30);
        if (last && m.from.shelf === last.to.shelf && m.to.shelf === last.from.shelf) s -= 60;
        if (s > pickScore) {
          pickScore = s;
          pick = m;
        }
      }
      if (!pick) break;
      b = applyMove(b, pick).board;
      path.push(pick);
      last = pick;
    }
    if (isWon(b)) return path;
  }
  return null;
}

/** True if at least one open shelf exists. Locked-only boards can never move. */
export function hasOpenShelf(board: Board): boolean {
  return board.shelves.some(isOpen);
}
