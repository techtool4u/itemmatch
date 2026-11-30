import { createRng, shuffle } from "../core/rng";
import type { ProductContents } from "./config";

/**
 * Weekly Race: be first of five to win 10 levels this week. The four rivals
 * are shop characters whose pace is set when the player joins, not real
 * players, and the race screen says so.
 */
export const RACE = { target: 10, unlockLevel: 10 } as const;

export const RIVALS = [
  { name: "Rosa's Bakery", art: "cone" },
  { name: "Benny's Deli", art: "burger" },
  { name: "Mo's Market", art: "canO" },
  { name: "Kiki's Kiosk", art: "lollyP" },
] as const;

export interface RaceState {
  week: string;
  joinedAt: number;
  wins: number;
  /** When the player reached the target, or 0. */
  finishedAt: number;
  claimed: boolean;
  /** Hours each rival needs to finish, fixed when the player joins. */
  rivalHours: number[];
}

const HOUR = 3600 * 1000;

/** Monday 00:00 local time of the week containing `now`. */
export function weekStart(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export function weekEnd(now: number): number {
  const d = new Date(weekStart(now));
  d.setDate(d.getDate() + 7);
  return d.getTime();
}

export function weekId(now: number): string {
  const d = new Date(weekStart(now));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function joinRace(now: number, seed = now): RaceState {
  const rng = createRng(seed);
  // A fast, a steady, a slow and a very slow rival, each with some jitter.
  const base = shuffle(rng, [14, 30, 60, 110]);
  return {
    week: weekId(now),
    joinedAt: now,
    wins: 0,
    finishedAt: 0,
    claimed: false,
    rivalHours: base.map((h) => Math.round(h * (0.75 + rng() * 0.5) * 10) / 10),
  };
}

/** The race's end: the end of the week it was joined in. */
export function raceEnds(r: RaceState): number {
  return weekEnd(r.joinedAt);
}

export function rivalWins(r: RaceState, i: number, at: number): number {
  const t = Math.max(0, Math.min(at, raceEnds(r)) - r.joinedAt) / (r.rivalHours[i] * HOUR);
  return Math.min(RACE.target, Math.floor(RACE.target * Math.pow(t, 0.9)));
}

export function rivalFinishedAt(r: RaceState, i: number): number {
  const at = r.joinedAt + r.rivalHours[i] * HOUR;
  return at <= raceEnds(r) ? at : 0;
}

export function addRaceWin(r: RaceState, now: number): RaceState {
  if (isOver(r, now) || r.finishedAt) return r;
  const wins = r.wins + 1;
  return { ...r, wins, finishedAt: wins >= RACE.target ? now : 0 };
}

/** Over when the player finishes, three rivals finish first, or the week ends. */
export function isOver(r: RaceState, now: number): boolean {
  if (r.finishedAt || now >= raceEnds(r)) return true;
  return r.rivalHours.filter((_, i) => rivalFinishedAt(r, i) && rivalFinishedAt(r, i) <= now).length >= 3;
}

export interface Standing {
  name: string;
  art: string;
  wins: number;
  finishedAt: number;
  you: boolean;
}

export function standings(r: RaceState, now: number): Standing[] {
  const at = r.finishedAt || now;
  const rows: Standing[] = r.rivalHours.map((_, i) => {
    const f = rivalFinishedAt(r, i);
    return { name: RIVALS[i].name, art: RIVALS[i].art, wins: rivalWins(r, i, at), finishedAt: f && f <= at ? f : 0, you: false };
  });
  rows.push({ name: "You", art: "bear", wins: r.wins, finishedAt: r.finishedAt, you: true });
  // Finishers first, by finish time; then by wins.
  return rows.sort((a, b) => {
    if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
    if (a.finishedAt || b.finishedAt) return a.finishedAt ? -1 : 1;
    return b.wins - a.wins || (a.you ? -1 : 1);
  });
}

export function place(r: RaceState, now: number): number {
  return standings(r, now).findIndex((s) => s.you) + 1;
}

export function raceReward(placeNo: number): ProductContents {
  return [{ coins: 600, cardPacks: 2 }, { coins: 300, cardPacks: 1 }, { coins: 150 }, { coins: 50 }, { coins: 50 }][placeNo - 1] ?? {};
}
