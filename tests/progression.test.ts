import { describe, expect, it } from "vitest";
import { createRng } from "../src/core/rng";
import { ALL_CARDS, CARD_RULES, CARD_SETS, addWin, newCards, oddsPercent, openPack, pendingRewards } from "../src/meta/cards";
import { completeLevel, grant, newSave } from "../src/meta/economy";
import { PASS, canClaim, claimableCount, currentPass, markClaimed, newPass, tierReached, tierRewards } from "../src/meta/pass";

const NOV = new Date(2026, 10, 20, 12).getTime();
const DEC = new Date(2026, 11, 2, 12).getTime();

describe("Pantry Pass", () => {
  it("earns tickets from wins and fills tiers", () => {
    let s = newSave(NOV);
    s = completeLevel(s, 1, 3, NOV); // 4 tickets
    s = completeLevel(s, 2, 1, NOV); // 2 tickets
    expect(s.pass.tickets).toBe(6);
    expect(tierReached(s.pass)).toBe(1);
  });

  it("lets everyone claim free rewards, Gold only after buying the pass, each once", () => {
    let p = { ...newPass(NOV), tickets: PASS.ticketsPerTier * 2 };
    expect(canClaim(p, 1, "free")).toBe(true);
    expect(canClaim(p, 1, "gold")).toBe(false);
    expect(canClaim(p, 3, "free")).toBe(false);
    p = markClaimed(p, 1, "free");
    expect(canClaim(p, 1, "free")).toBe(false);
    const s = grant({ ...newSave(NOV), pass: p }, { passGold: true }, NOV);
    expect(canClaim(s.pass, 1, "gold")).toBe(true);
    expect(claimableCount(s.pass)).toBe(3);
  });

  it("starts a fresh season each month and has a finale at tier 30", () => {
    const p = { ...newPass(NOV), tickets: 50, gold: true };
    expect(currentPass(p, NOV)).toBe(p);
    expect(currentPass(p, DEC).tickets).toBe(0);
    expect(currentPass(p, DEC).gold).toBe(false);
    expect(tierRewards(PASS.tiers).gold.coins).toBe(2500);
  });
});

describe("card collection", () => {
  it("gives a pack every 5 wins", () => {
    let c = newCards();
    for (let i = 0; i < 4; i++) c = addWin(c);
    expect(c.packs).toBe(0);
    c = addWin(c);
    expect(c.packs).toBe(1);
    expect(c.winsTowardPack).toBe(0);
  });

  it("opens packs of 3, turns duplicates into coins, and needs a pack to open", () => {
    expect(openPack(newCards(), createRng(1))).toBeNull();
    let c = { ...newCards(), packs: 40 };
    let coins = 0;
    const rng = createRng(7);
    for (let i = 0; i < 40; i++) {
      const r = openPack(c, rng)!;
      expect(r.cards).toHaveLength(CARD_RULES.cardsPerPack);
      coins += r.duplicateCoins;
      c = r.state;
    }
    expect(coins).toBeGreaterThan(0);
    expect(Object.keys(c.owned).length).toBeGreaterThan(15);
  });

  it("reports finished sets and the finished album", () => {
    const owned = Object.fromEntries(CARD_SETS[0].cards.map((k) => [k.id, 1]));
    expect(pendingRewards({ ...newCards(), owned }).sets.map((s) => s.id)).toEqual(["drinks"]);
    const all = Object.fromEntries(ALL_CARDS.map((k) => [k.id, 1]));
    expect(pendingRewards({ ...newCards(), owned: all }).album).toBe(true);
  });

  it("publishes drop odds that add up to 100%", () => {
    expect(oddsPercent(1) + oddsPercent(2) + oddsPercent(3)).toBe(100);
  });
});
