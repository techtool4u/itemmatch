import { describe, expect, it } from "vitest";
import { canShowInterstitial, canShowRewarded, recordRewarded } from "../src/meta/adPolicy";
import { CONFIG, PRODUCTS } from "../src/meta/config";
import {
  canPlay,
  completeLevel,
  continueCost,
  grant,
  loseLife,
  newSave,
  nextLifeIn,
  spendCoins,
  starsFor,
  tickLives,
  useBooster,
} from "../src/meta/economy";

const T0 = new Date(2026, 0, 10, 12, 0, 0).getTime();
const MIN = 60 * 1000;

describe("lives", () => {
  it("loses a life and regrows one every 30 minutes up to 5", () => {
    let s = newSave(T0);
    s = loseLife(loseLife(s, T0), T0);
    expect(s.lives).toBe(3);
    expect(nextLifeIn(s, T0)).toBe(30 * MIN);
    expect(tickLives(s, T0 + 31 * MIN).lives).toBe(4);
    expect(tickLives(s, T0 + 10 * 60 * MIN).lives).toBe(CONFIG.lives.max);
  });

  it("blocks play at zero lives unless unlimited lives are active", () => {
    let s = newSave(T0);
    for (let i = 0; i < 5; i++) s = loseLife(s, T0);
    expect(canPlay(s, T0)).toBe(false);
    s = grant(s, { unlimitedLivesMinutes: 60 }, T0);
    expect(canPlay(s, T0 + 30 * MIN)).toBe(true);
    expect(loseLife(s, T0).lives).toBe(0);
  });
});

describe("coins, boosters and products", () => {
  it("refuses to spend coins or boosters the player does not have", () => {
    const s = { ...newSave(T0), coins: 100, boosters: { hint: 0, shuffle: 1, freeze: 0, magnet: 0 } };
    expect(spendCoins(s, 900)).toBeNull();
    expect(useBooster(s, "hint")).toBeNull();
    expect(useBooster(s, "shuffle")!.boosters.shuffle).toBe(0);
  });

  it("grants every product's contents", () => {
    const bundle = PRODUCTS.find((p) => p.id === "remove_ads_starter")!;
    const s = grant(newSave(T0), bundle.contents, T0);
    expect(s.removeAds).toBe(true);
    expect(s.coins).toBe(CONFIG.startingCoins + 2500);
    expect(s.boosters.magnet).toBe(CONFIG.startingBoosters.magnet + 3);
  });

  it("pays 40 coins per win, unlocks the next level, keeps best stars", () => {
    let s = completeLevel(newSave(T0), 1, 3, T0);
    s = completeLevel(s, 1, 1, T0);
    expect(s.level).toBe(2);
    expect(s.stars[1]).toBe(3);
    expect(s.coins).toBe(CONFIG.startingCoins + 80);
  });

  it("scores stars from time left and escalates continue prices", () => {
    expect(starsFor(60, 100)).toBe(3);
    expect(starsFor(30, 100)).toBe(2);
    expect(starsFor(5, 100)).toBe(1);
    expect([0, 1, 2, 5].map(continueCost)).toEqual([900, 1400, 1900, 1900]);
  });
});

describe("ad rules", () => {
  it("shows interstitials only from level 20, 3 minutes apart, never after a rewarded ad or with Remove Ads", () => {
    const s = newSave(T0);
    expect(canShowInterstitial(s, 19, T0, false)).toBe(false);
    expect(canShowInterstitial(s, 20, T0, false)).toBe(true);
    expect(canShowInterstitial(s, 20, T0, true)).toBe(false);
    expect(canShowInterstitial({ ...s, lastInterstitialAt: T0 - MIN }, 25, T0, false)).toBe(false);
    expect(canShowInterstitial({ ...s, removeAds: true }, 25, T0, false)).toBe(false);
  });

  it("caps rewarded ads per placement per day and resets the next day", () => {
    let s = newSave(T0);
    for (let i = 0; i < CONFIG.ads.freeCoinsDailyCap; i++) s = recordRewarded(s, "free_coins", T0);
    expect(canShowRewarded(s, "free_coins", T0)).toBe(false);
    expect(canShowRewarded(s, "continue", T0)).toBe(true);
    expect(canShowRewarded(s, "free_coins", T0 + 24 * 60 * MIN)).toBe(true);
  });
});
