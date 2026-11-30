import type { ProductContents } from "./config";

/** Pantry Club: an auto-renewing monthly subscription. */
export const CLUB = {
  productId: "club_monthly",
  /** RevenueCat entitlement id that the subscription unlocks. */
  entitlement: "club",
  dailyCoins: 300,
  dailyUnlimitedLivesMinutes: 60,
  /** Used only by the test store, which has no renewal of its own. */
  testPeriodDays: 30,
} as const;

export interface ClubState {
  /** When the current paid period ends, in ms. 0 means never subscribed. */
  activeUntil: number;
  /** Local date of the last daily gift. */
  lastDaily: string;
}

export function newClub(): ClubState {
  return { activeUntil: 0, lastDaily: "" };
}

export function clubActive(c: ClubState | undefined, now: number): boolean {
  return !!c && c.activeUntil > now;
}

export function dayOf(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function dailyGiftDue(c: ClubState, now: number): boolean {
  return clubActive(c, now) && c.lastDaily !== dayOf(now);
}

export const dailyGift: ProductContents = {
  coins: CLUB.dailyCoins,
  unlimitedLivesMinutes: CLUB.dailyUnlimitedLivesMinutes,
};

export const CLUB_PERKS = [
  "No pop-up or banner ads",
  `${CLUB.dailyCoins} coins every day`,
  `${CLUB.dailyUnlimitedLivesMinutes} minutes of unlimited lives every day`,
  "Pantry Pass Gold included every season",
];
