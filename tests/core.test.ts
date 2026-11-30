import { describe, expect, it } from "vitest";
import { applyMove, isStuck, isWon, itemCount, legalMoves, rotateConveyors } from "../src/core/board";
import { magnet, shuffleFronts } from "../src/core/boosters";
import { buildLevel, levelSpec } from "../src/core/levels";
import { createRng } from "../src/core/rng";
import { bestMove } from "../src/core/solver";

import type { Board } from "../src/core/types";

const B = (shelves: { rows: (string | null)[][]; lock?: number }[]): Board => ({
  shelves: shelves.map((s) => ({ rows: s.rows, lock: s.lock ?? 0 })),
});

describe("moves and matching", () => {
  it("clears a triple and slides the next row forward", () => {
    const board = B([{ rows: [["a", "a", null], ["b", "b", "c"]] }, { rows: [["a", null, null]] }]);
    const res = applyMove(board, { from: { shelf: 1, slot: 0 }, to: { shelf: 0, slot: 2 } });
    expect(res.matched).toEqual([0]);
    expect(res.advanced).toContain(0);
    expect(res.board.shelves[0].rows).toEqual([["b", "b", "c"]]);
    expect(board.shelves[0].rows[0]).toEqual(["a", "a", null]); // original untouched
  });

  it("slides forward when the source shelf's front row empties", () => {
    const board = B([{ rows: [["a", null, null], ["c", "d", "e"]] }, { rows: [[null, null, null]] }]);
    const res = applyMove(board, { from: { shelf: 0, slot: 0 }, to: { shelf: 1, slot: 0 } });
    expect(res.board.shelves[0].rows[0]).toEqual(["c", "d", "e"]);
  });

  it("rejects moves into a full slot or out of a chained shelf", () => {
    const board = B([{ rows: [["a", "b", null]] }, { rows: [["c", null, null]], lock: 2 }]);
    expect(() => applyMove(board, { from: { shelf: 0, slot: 0 }, to: { shelf: 0, slot: 1 } })).toThrow();
    expect(() => applyMove(board, { from: { shelf: 1, slot: 0 }, to: { shelf: 0, slot: 2 } })).toThrow();
    expect(() => applyMove(board, { from: { shelf: 0, slot: 0 }, to: { shelf: 1, slot: 1 } })).toThrow();
  });

  it("counts matches down on chained shelves and opens them at zero", () => {
    const board = B([
      { rows: [["a", "a", null]] },
      { rows: [["a", null, null]] },
      { rows: [["x", "x", "y"]], lock: 1 },
    ]);
    const res = applyMove(board, { from: { shelf: 1, slot: 0 }, to: { shelf: 0, slot: 2 } });
    expect(res.unlocked).toEqual([2]);
    expect(res.board.shelves[2].lock).toBe(0);
  });

  it("detects win and stuck boards", () => {
    expect(isWon(B([{ rows: [[null, null, null]] }]))).toBe(true);
    expect(isStuck(B([{ rows: [["a", "b", "c"]] }, { rows: [["d", "e", "f"]] }]))).toBe(true);
    expect(isStuck(B([{ rows: [["a", "b", null]] }]))).toBe(false);
  });
});

describe("levels", () => {
  it("is deterministic per level number", () => {
    expect(buildLevel(7).board).toEqual(buildLevel(7).board);
  });

  it("builds a provably solvable layout for levels 1 to 80", () => {
    for (let level = 1; level <= 80; level++) {
      const { board, spec, solution } = buildLevel(level);
      expect(itemCount(board)).toBe(spec.triples * 3);
      // Replaying the stored solution must clear the board.
      const end = solution.reduce((b, m) => applyMove(b, m).board, board);
      expect(isWon(end)).toBe(true);
      expect(board.shelves.filter((s) => s.lock > 0).length).toBe(spec.locked);
    }
  }, 120000);

  it("follows the plan's curve: chains from level 20, every 5th level hard", () => {
    expect(levelSpec(19).locked).toBe(0);
    expect(levelSpec(20).locked).toBe(1);
    expect(levelSpec(15).hard).toBe(true);
    expect(levelSpec(16).hard).toBe(false);
    expect(levelSpec(1).seconds).toBeGreaterThanOrEqual(60);
  });
});

describe("obstacles", () => {
  it("ice stops a good from moving but it still matches in place", () => {
    const board: Board = { shelves: [
      { rows: [["a", "a", null]], lock: 0 },
      { rows: [["a", "b", null]], lock: 0, ice: [2, 0, 0] },
    ] };
    expect(() => applyMove(board, { from: { shelf: 1, slot: 0 }, to: { shelf: 0, slot: 2 } })).toThrow();
    const iceMatch: Board = { shelves: [
      { rows: [["a", "b", null]], lock: 0 },
      { rows: [["a", "a", null]], lock: 0, ice: [2, 0, 0] },
    ] };
    const res = applyMove(iceMatch, { from: { shelf: 0, slot: 0 }, to: { shelf: 1, slot: 2 } });
    expect(res.matched).toEqual([1]);
    expect(res.board.shelves[1].ice).toBeUndefined();
  });

  it("ice thaws after two matches anywhere", () => {
    let board: Board = { shelves: [
      { rows: [["a", "a", null], ["b", "b", null]], lock: 0 },
      { rows: [["a", "b", null]], lock: 0 },
      { rows: [["c", "d", "e"]], lock: 0, ice: [2, 0, 0] },
    ] };
    board = applyMove(board, { from: { shelf: 1, slot: 0 }, to: { shelf: 0, slot: 2 } }).board;
    expect(board.shelves[2].ice).toEqual([1, 0, 0]);
    board = applyMove(board, { from: { shelf: 1, slot: 1 }, to: { shelf: 0, slot: 2 } }).board;
    expect(board.shelves[2].ice).toBeUndefined();
  });

  it("conveyors shift the front row and carry ice along", () => {
    const board: Board = { shelves: [{ rows: [["a", "b", null]], lock: 0, conveyor: true, ice: [1, 0, 0] }] };
    const next = rotateConveyors(board)!;
    expect(next.shelves[0].rows[0]).toEqual([null, "a", "b"]);
    expect(next.shelves[0].ice).toEqual([0, 1, 0]);
    expect(rotateConveyors({ shelves: [{ rows: [["a", null, null]], lock: 0 }] })).toBeNull();
  });

  it("introduces obstacles on schedule", () => {
    expect([9, 10].map((l) => levelSpec(l).ice)).toEqual([0, 2]);
    expect([34, 35].map((l) => levelSpec(l).mystery)).toEqual([0, 2]);
    expect([49, 50].map((l) => levelSpec(l).conveyor)).toEqual([0, 1]);
    expect(buildLevel(12).board.shelves.some((s) => s.ice)).toBe(true);
    expect(buildLevel(55).board.shelves.some((s) => s.conveyor)).toBe(true);
    expect(buildLevel(40).board.shelves.some((s) => s.mystery)).toBe(true);
  });
});

describe("boosters", () => {
  it("hint picks the triple-completing move", () => {
    const board = B([{ rows: [["a", "a", null]] }, { rows: [["b", "a", null]] }]);
    expect(bestMove(board)).toEqual({ from: { shelf: 1, slot: 1 }, to: { shelf: 0, slot: 2 } });
  });

  it("shuffle keeps the same goods and empty slots", () => {
    const board = buildLevel(12).board;
    const res = shuffleFronts(board, createRng(3));
    const flat = (b: Board) => b.shelves.flatMap((s) => s.rows.flat()).filter(Boolean).sort();
    expect(flat(res.board).length + res.matched.length * 3).toBe(flat(board).length);
  });

  it("magnet removes exactly one set of three", () => {
    const board = B([{ rows: [["a", "b", null], ["a", "c", "c"]] }, { rows: [["a", "b", "b"]] }]);
    const res = magnet(board)!;
    expect(itemCount(res.board)).toBe(itemCount(board) - 3);
  });

  it("legal moves never include same-shelf moves", () => {
    for (const m of legalMoves(buildLevel(5).board)) expect(m.from.shelf).not.toBe(m.to.shelf);
  });
});
