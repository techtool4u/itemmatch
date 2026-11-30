import { describe, expect, it } from "vitest";
import { canShowInterstitial, showsBanner } from "../src/meta/adPolicy";
import { CLUB, clubActive, dailyGiftDue, dayOf } from "../src/meta/club";
import { completeLevel, newSave, type SaveData } from "../src/meta/economy";
import { canClaim, currentPass, PASS } from "../src/meta/pass";
import { RACE, addRaceWin, isOver, joinRace, place, raceEnds, raceReward, rivalWins, standings, weekStart } from "../src/meta/race";

const HOUR = 3600 * 1000;
// A Monday morning, so a whole week is ahead.
const MON = new Date(2026, 10, 30, 9, 0, 0).getTime();

describe("Pantry Club", () => {
  it("is active only inside the paid period", () => {
    const c = { activeUntil: MON + 10 * HOUR, lastDaily: "" };
    expect(clubActive(c, MON)).toBe(true);
    expect(clubActive(c, MON + 11 * HOUR)).toBe(false);
  });

  it("removes interstitials and banners while active", () => {
    const s = { ...newSave(MON), club: { activeUntil: MON + HOUR, lastDaily: "" } };
    expect(showsBanner(s, MON)).toBe(false);
    expect(canShowInterstitial(s, 30, MON, false)).toBe(false);
    expect(showsBanner(s, MON + 2 * HOUR)).toBe(true);
  });

  it("gives one daily gift per day", () => {
    const c = { activeUntil: MON + 48 * HOUR, lastDaily: "" };
    expect(dailyGiftDue(c, MON)).toBe(true);
    expect(dailyGiftDue({ ...c, lastDaily: dayOf(MON) }, MON)).toBe(false);
    expect(dailyGiftDue({ ...c, lastDaily: dayOf(MON) }, MON + 24 * HOUR)).toBe(true);
    expect(CLUB.dailyCoins).toBe(300);
  });

  it("includes Pass Gold", () => {
    const p = { ...currentPass(undefined, MON, true), tickets: PASS.ticketsPerTier };
    expect(canClaim(p, 1, "gold")).toBe(true);
  });
});

describe("Weekly Race", () => {
  it("weeks start on Monday", () => {
    expect(new Date(weekStart(MON + 3 * 24 * HOUR)).getDay()).toBe(1);
  });

  it("counts wins only after joining and finishes at 10", () => {
    let s: SaveData = { ...newSave(MON), race: joinRace(MON, 1) };
    for (let i = 0; i < RACE.target; i++) s = completeLevel(s, i + 1, 3, MON + i * 60000);
    expect(s.race!.wins).toBe(RACE.target);
    expect(s.race!.finishedAt).toBeGreaterThan(0);
    expect(isOver(s.race!, MON + HOUR)).toBe(true);
    // Finishing within minutes beats every rival.
    expect(place(s.race!, MON + HOUR)).toBe(1);
    expect(raceReward(1).coins).toBe(600);
  });

  it("rivals move on their own and can win if the player doesn't play", () => {
    const r = joinRace(MON, 2);
    expect(rivalWins(r, 0, MON)).toBe(0);
    const late = raceEnds(r) - HOUR;
    const st = standings(r, late);
    expect(st[0].you).toBe(false);
    expect(place(r, late)).toBeGreaterThan(3);
    expect(isOver(r, late)).toBe(true);
  });

  it("stops counting wins once the race is over", () => {
    const r = { ...joinRace(MON, 3), finishedAt: MON + HOUR, wins: RACE.target };
    expect(addRaceWin(r, MON + 2 * HOUR).wins).toBe(RACE.target);
  });
});

describe("cloud save and remote config", () => {
  it("prefers the newer save, and always the cloud on a fresh install", async () => {
    const { pickSave } = await import("../src/meta/cloud");
    const a = { ...newSave(MON), savedAt: 100 };
    expect(pickSave(a, null)).toBe("local");
    expect(pickSave(a, { ...a, savedAt: 200 })).toBe("cloud");
    expect(pickSave(a, { ...a, savedAt: 50 })).toBe("local");
    expect(pickSave({ ...a, savedAt: 0 }, { ...a, savedAt: 50 })).toBe("cloud");
  });

  it("only takes known keys with matching types from Remote Config", async () => {
    const { applyOverrides } = await import("../src/meta/remoteConfig");
    const target = { rewards: { winCoins: 40 }, continues: { coinCosts: [900, 1400] }, name: "x" };
    const changed = applyOverrides(
      JSON.stringify({ rewards: { winCoins: 55, bogus: 1 }, continues: { coinCosts: [500, 800, 1100] }, name: 5, extra: true }),
      target as never,
    );
    expect(target.rewards.winCoins).toBe(55);
    expect(target.continues.coinCosts).toEqual([500, 800, 1100]);
    expect(target.name).toBe("x");
    expect(changed.sort()).toEqual(["continues.coinCosts", "rewards.winCoins"]);
    expect(applyOverrides("not json", target as never)).toEqual([]);
  });
});
