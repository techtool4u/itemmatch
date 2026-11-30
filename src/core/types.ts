/** An item is identified by its sprite key, e.g. "soda" or "milk". */
export type ItemId = string;

/** One row of a shelf. Always exactly SLOTS entries; null is an empty slot. */
export type Row = (ItemId | null)[];

export interface Shelf {
  /** rows[0] is the front row the player can touch; later rows wait behind it. */
  rows: Row[];
  /** Matches still needed before a chained shelf opens. 0 means open. */
  lock: number;
  /** Ice on each front slot: matches still needed to thaw. A frozen good can't move but can still be matched in place. */
  ice?: number[];
  /** Mystery shelf: the rows waiting behind the front are hidden. */
  mystery?: boolean;
  /** Conveyor shelf: the front row shifts one slot every few seconds. */
  conveyor?: boolean;
}

export interface Board {
  shelves: Shelf[];
}

export interface SlotRef {
  shelf: number;
  slot: number;
}

export interface Move {
  from: SlotRef;
  to: SlotRef;
}

export interface MoveResult {
  board: Board;
  /** Shelves whose front row cleared as a triple during this move. */
  matched: number[];
  /** Shelves that just opened because their lock reached 0. */
  unlocked: number[];
  /** Shelves whose next row slid forward. */
  advanced: number[];
}

export const SLOTS = 3;
