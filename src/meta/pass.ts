import type { BoosterId, ProductContents } from "./config";

/** Pantry Pass: a monthly season. Every win earns tickets; tickets fill tiers; each tier has a free and a Gold reward. */
export const PASS = { tiers: 30, ticketsPerTier: 5, goldProductId: "pass_gold" } as const;

export interface PassReward extends ProductContents {
  cardPacks?: number;
}

export interface PassState {
  season: string;
  tickets: number;
  gold: boolean;
  claimedFree: number[];
  claimedGold: number[];
}

export function seasonId(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function seasonEndsIn(now: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - now;
}

export function newPass(now: number): PassState {
  return { season: seasonId(now), tickets: 0, gold: false, claimedFree: [], claimedGold: [] };
}

/** A new month starts a fresh season. Pantry Club members get Gold automatically. */
export function currentPass(p: PassState | undefined, now: number, club = false): PassState {
  const cur = p && p.season === seasonId(now) ? p : newPass(now);
  return club && !cur.gold ? { ...cur, gold: true } : cur;
}

/** Tickets for a win: one plus the stars earned. */
export function ticketsForWin(stars: number): number {
  return 1 + stars;
}

export function tierReached(p: PassState): number {
  return Math.min(PASS.tiers, Math.floor(p.tickets / PASS.ticketsPerTier));
}

const b = (id: BoosterId, n: number): PassReward => ({ boosters: { [id]: n } });
const freeCycle: PassReward[] = [{ coins: 50 }, b("hint", 1), { coins: 75 }, b("shuffle", 1), { cardPacks: 1 }];
const goldCycle: PassReward[] = [
  { coins: 200 },
  b("magnet", 2),
  { unlimitedLivesMinutes: 30 },
  b("freeze", 2),
  { cardPacks: 2 },
];

/** Rewards for a tier (1-based). Tier 30 is the season finale. */
export function tierRewards(tier: number): { free: PassReward; gold: PassReward } {
  if (tier === PASS.tiers) {
    return {
      free: { coins: 500, cardPacks: 1 },
      gold: { coins: 2500, cardPacks: 3, boosters: { hint: 3, shuffle: 3, freeze: 3, magnet: 3 } },
    };
  }
  return { free: freeCycle[(tier - 1) % freeCycle.length], gold: goldCycle[(tier - 1) % goldCycle.length] };
}

export function canClaim(p: PassState, tier: number, track: "free" | "gold"): boolean {
  if (tier < 1 || tier > tierReached(p)) return false;
  if (track === "gold") return p.gold && !p.claimedGold.includes(tier);
  return !p.claimedFree.includes(tier);
}

export function markClaimed(p: PassState, tier: number, track: "free" | "gold"): PassState {
  return track === "gold" ? { ...p, claimedGold: [...p.claimedGold, tier] } : { ...p, claimedFree: [...p.claimedFree, tier] };
}

/** Number of rewards ready to claim, for the badge on the home screen. */
export function claimableCount(p: PassState): number {
  let n = 0;
  for (let t = 1; t <= tierReached(p); t++) {
    if (canClaim(p, t, "free")) n++;
    if (canClaim(p, t, "gold")) n++;
  }
  return n;
}
