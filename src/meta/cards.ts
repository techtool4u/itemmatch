import type { Rng } from "../core/rng";
import type { ProductContents } from "./config";

/** Card collection: four albums of six cards. Packs hold 3 random cards; duplicates turn into coins. */
export interface CardDef {
  id: string;
  name: string;
  art: string;
  rarity: 1 | 2 | 3;
}

export interface CardSet {
  id: string;
  name: string;
  cards: CardDef[];
  reward: ProductContents;
}

const card = (id: string, name: string, rarity: 1 | 2 | 3, art = id): CardDef => ({ id, name, art, rarity });
const setReward: ProductContents = { coins: 500, boosters: { hint: 2, shuffle: 2, freeze: 2, magnet: 2 } };

export const CARD_SETS: CardSet[] = [
  {
    id: "drinks",
    name: "Fizzy Drinks",
    reward: setReward,
    cards: [card("soda", "Fizzo Cola", 1), card("lime", "Limo Soda", 1), card("canG", "Zesta Can", 1), card("canO", "Sunny Can", 2), card("juice", "Juicy Carton", 2), card("milk", "Moo Milk", 3)],
  },
  {
    id: "snacks",
    name: "Snack Bar",
    reward: setReward,
    cards: [card("lollyG", "Lime Lolly", 1), card("lollyP", "Berry Lolly", 1), card("chips", "Crunch Chips", 1), card("cone", "Mint Cone", 2), card("burger", "Big Burger", 2), card("bucket", "Chicken Bucket", 3)],
  },
  {
    id: "toys",
    name: "Toy Corner",
    reward: setReward,
    cards: [card("bear", "Teddy", 1), card("gift", "Gift Box", 1), card("star", "Gold Star", 1), card("skin", "Shelf Paint", 2), card("chest", "Treasure Chest", 2), card("trophy", "Trophy", 3)],
  },
  {
    id: "shop",
    name: "Shop Life",
    reward: setReward,
    cards: [card("coffee", "Morning Coffee", 1), card("cart", "Trolley", 1), card("ticket", "Raffle Ticket", 1), card("clock", "Shop Clock", 2), card("coin", "Lucky Coin", 2), card("pile", "Coin Pile", 3)],
  },
];

export const CARD_RULES = {
  cardsPerPack: 3,
  winsPerPack: 5,
  duplicateCoins: 10,
  albumCompleteReward: { coins: 2000 } as ProductContents,
  /** Drop weights by rarity. Shown to players in the album, as store rules require for random packs. */
  rarityWeights: { 1: 60, 2: 30, 3: 10 } as Record<1 | 2 | 3, number>,
};

export const ALL_CARDS = CARD_SETS.flatMap((s) => s.cards);
export const cardArt = (id: string) => ALL_CARDS.find((c) => c.id === id)?.art ?? id;

export interface CardState {
  owned: Record<string, number>;
  packs: number;
  winsTowardPack: number;
  setsClaimed: string[];
  albumClaimed: boolean;
}

export function newCards(): CardState {
  return { owned: {}, packs: 0, winsTowardPack: 0, setsClaimed: [], albumClaimed: false };
}

/** Each win moves the pack meter; every 5th win adds a pack. */
export function addWin(c: CardState): CardState {
  const w = c.winsTowardPack + 1;
  return w >= CARD_RULES.winsPerPack ? { ...c, winsTowardPack: 0, packs: c.packs + 1 } : { ...c, winsTowardPack: w };
}

export function oddsPercent(rarity: 1 | 2 | 3): number {
  const w = CARD_RULES.rarityWeights;
  const total = w[1] + w[2] + w[3];
  return Math.round((w[rarity] / total) * 100);
}

function drawOne(rng: Rng): CardDef {
  const w = CARD_RULES.rarityWeights;
  let roll = rng() * (w[1] + w[2] + w[3]);
  let rarity: 1 | 2 | 3 = 3;
  for (const r of [1, 2, 3] as const) {
    if (roll < w[r]) {
      rarity = r;
      break;
    }
    roll -= w[r];
  }
  const pool = ALL_CARDS.filter((c) => c.rarity === rarity);
  return pool[Math.floor(rng() * pool.length)];
}

export interface PackResult {
  state: CardState;
  cards: { card: CardDef; isNew: boolean }[];
  duplicateCoins: number;
}

export function openPack(c: CardState, rng: Rng): PackResult | null {
  if (c.packs <= 0) return null;
  const owned = { ...c.owned };
  const cards: PackResult["cards"] = [];
  let dupes = 0;
  for (let i = 0; i < CARD_RULES.cardsPerPack; i++) {
    const card = drawOne(rng);
    const isNew = !owned[card.id];
    if (!isNew) dupes++;
    owned[card.id] = (owned[card.id] ?? 0) + 1;
    cards.push({ card, isNew });
  }
  return { state: { ...c, owned, packs: c.packs - 1 }, cards, duplicateCoins: dupes * CARD_RULES.duplicateCoins };
}

export function setComplete(c: CardState, set: CardSet): boolean {
  return set.cards.every((k) => (c.owned[k.id] ?? 0) > 0);
}

/** Sets finished but not yet rewarded, and whether the whole album is newly finished. */
export function pendingRewards(c: CardState): { sets: CardSet[]; album: boolean } {
  const sets = CARD_SETS.filter((s) => setComplete(c, s) && !c.setsClaimed.includes(s.id));
  const album = !c.albumClaimed && CARD_SETS.every((s) => setComplete(c, s));
  return { sets, album };
}
