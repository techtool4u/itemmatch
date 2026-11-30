import { CONFIG, type RewardedPlacement } from "./config";
import { adFree, type SaveData } from "./economy";

export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function counts(s: SaveData, now: number) {
  return s.rewardedDay === dayKey(now) ? s.rewardedCounts : {};
}

/** Rewarded ads are always optional, but capped per placement per day. */
export function canShowRewarded(s: SaveData, placement: RewardedPlacement, now: number): boolean {
  const cap = placement === "free_coins" ? CONFIG.ads.freeCoinsDailyCap : CONFIG.ads.rewardedDailyCapPerPlacement;
  return (counts(s, now)[placement] ?? 0) < cap;
}

export function recordRewarded(s: SaveData, placement: RewardedPlacement, now: number): SaveData {
  const c = { ...counts(s, now) };
  c[placement] = (c[placement] ?? 0) + 1;
  return { ...s, rewardedDay: dayKey(now), rewardedCounts: c };
}

/**
 * Interstitials: only from level 20, at most one per 3 minutes, never right
 * after a rewarded ad, never for players who bought Remove Ads.
 */
export function canShowInterstitial(
  s: SaveData,
  levelJustPlayed: number,
  now: number,
  watchedRewardedThisScreen: boolean,
): boolean {
  if (adFree(s, now) || watchedRewardedThisScreen) return false;
  if (levelJustPlayed < CONFIG.ads.interstitialFromLevel) return false;
  return now - s.lastInterstitialAt >= CONFIG.ads.interstitialMinGapMs;
}

export function showsBanner(s: SaveData, now = Date.now()): boolean {
  return !adFree(s, now);
}
