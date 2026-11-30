import { addWin, newCards, type CardState } from "./cards";
import { clubActive, newClub, type ClubState } from "./club";
import { addRaceWin, type RaceState } from "./race";
import { BOOSTERS, CONFIG, type BoosterId, type ProductContents, type RewardedPlacement } from "./config";
import { currentPass, newPass, ticketsForWin, type PassState } from "./pass";

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
}

export interface SaveData {
  version: 1;
  level: number;
  coins: number;
  lives: number;
  /** When the next life started counting back, in ms. */
  livesClock: number;
  unlimitedLivesUntil: number;
  boosters: Record<BoosterId, number>;
  removeAds: boolean;
  ownedProducts: string[];
  lastInterstitialAt: number;
  /** Rewarded ad views today, per placement, keyed by local date. */
  rewardedDay: string;
  rewardedCounts: Partial<Record<RewardedPlacement, number>>;
  stars: Record<number, number>;
  pass: PassState;
  cards: CardState;
  settings: Settings;
  club: ClubState;
  /** The weekly race the player joined, if any. */
  race: RaceState | null;
  /** When this save last changed, for picking between device and cloud copies. */
  savedAt: number;
}

export function newSave(now: number): SaveData {
  return {
    version: 1,
    level: 1,
    coins: CONFIG.startingCoins,
    lives: CONFIG.lives.max,
    livesClock: now,
    unlimitedLivesUntil: 0,
    boosters: { ...CONFIG.startingBoosters },
    removeAds: false,
    ownedProducts: [],
    lastInterstitialAt: 0,
    rewardedDay: "",
    rewardedCounts: {},
    stars: {},
    pass: newPass(now),
    cards: newCards(),
    settings: { sound: true, music: true, haptics: true },
    club: newClub(),
    race: null,
    savedAt: 0,
  };
}

/** Remove Ads bought, or an active Pantry Club. */
export function adFree(s: SaveData, now: number): boolean {
  return s.removeAds || clubActive(s.club, now);
}

const regenMs = CONFIG.lives.regenMinutes * 60 * 1000;

/** Bring lives up to date with the clock. Call before reading lives. */
export function tickLives(s: SaveData, now: number): SaveData {
  if (s.lives >= CONFIG.lives.max) return { ...s, livesClock: now };
  const gained = Math.floor((now - s.livesClock) / regenMs);
  if (gained <= 0) return s;
  const lives = Math.min(CONFIG.lives.max, s.lives + gained);
  return { ...s, lives, livesClock: lives >= CONFIG.lives.max ? now : s.livesClock + gained * regenMs };
}

export function hasUnlimitedLives(s: SaveData, now: number): boolean {
  return s.unlimitedLivesUntil > now;
}

export function canPlay(s: SaveData, now: number): boolean {
  return hasUnlimitedLives(s, now) || tickLives(s, now).lives > 0;
}

/** Milliseconds until the next life, or 0 when full. */
export function nextLifeIn(s: SaveData, now: number): number {
  const t = tickLives(s, now);
  if (t.lives >= CONFIG.lives.max) return 0;
  return Math.max(0, t.livesClock + regenMs - now);
}

export function loseLife(s: SaveData, now: number): SaveData {
  if (hasUnlimitedLives(s, now)) return s;
  const t = tickLives(s, now);
  const wasFull = t.lives >= CONFIG.lives.max;
  return { ...t, lives: Math.max(0, t.lives - 1), livesClock: wasFull ? now : t.livesClock };
}

export function addLives(s: SaveData, n: number, now: number): SaveData {
  const t = tickLives(s, now);
  return { ...t, lives: Math.min(CONFIG.lives.max, t.lives + n) };
}

export function spendCoins(s: SaveData, amount: number): SaveData | null {
  return s.coins >= amount ? { ...s, coins: s.coins - amount } : null;
}

export function useBooster(s: SaveData, id: BoosterId): SaveData | null {
  return s.boosters[id] > 0 ? { ...s, boosters: { ...s.boosters, [id]: s.boosters[id] - 1 } } : null;
}

export function grant(s: SaveData, c: ProductContents, now: number): SaveData {
  const boosters = { ...s.boosters };
  for (const id of BOOSTERS) boosters[id] += c.boosters?.[id] ?? 0;
  const pass = currentPass(s.pass, now, clubActive(s.club, now));
  return {
    ...s,
    coins: s.coins + (c.coins ?? 0),
    removeAds: s.removeAds || !!c.removeAds,
    boosters,
    pass: c.passGold ? { ...pass, gold: true } : pass,
    cards: c.cardPacks ? { ...s.cards, packs: s.cards.packs + c.cardPacks } : s.cards,
    unlimitedLivesUntil: c.unlimitedLivesMinutes
      ? Math.max(now, s.unlimitedLivesUntil) + c.unlimitedLivesMinutes * 60 * 1000
      : s.unlimitedLivesUntil,
  };
}

/** Stars from time left: 3 above half the clock, 2 above a quarter, else 1. */
export function starsFor(secondsLeft: number, total: number): number {
  const f = secondsLeft / total;
  return f > 0.5 ? 3 : f > 0.25 ? 2 : 1;
}

/** A win pays coins, unlocks the next level, earns pass tickets and moves the card pack meter. */
export function completeLevel(s: SaveData, level: number, stars: number, now: number): SaveData {
  const pass = currentPass(s.pass, now, clubActive(s.club, now));
  return {
    ...s,
    level: Math.max(s.level, level + 1),
    coins: s.coins + CONFIG.rewards.winCoins,
    stars: { ...s.stars, [level]: Math.max(stars, s.stars[level] ?? 0) },
    pass: { ...pass, tickets: pass.tickets + ticketsForWin(stars) },
    cards: addWin(s.cards),
    race: s.race ? addRaceWin(s.race, now) : null,
  };
}

export function continueCost(continuesUsed: number): number {
  const costs = CONFIG.continues.coinCosts;
  return costs[Math.min(continuesUsed, costs.length - 1)];
}
