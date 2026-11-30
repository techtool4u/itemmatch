/**
 * Tunable numbers from the game plan. In production these come from
 * Firebase Remote Config so prices, caps and difficulty can change without
 * an app update; these values are the defaults.
 */
export const CONFIG: GameConfig = {
  lives: { max: 5, regenMinutes: 30, refillCoins: 600 },
  rewards: { winCoins: 40, tripleMultiplier: 3, freeCoinsAd: 50 },
  continues: { seconds: 60, adSeconds: 30, coinCosts: [900, 1400, 1900] },
  boosters: { buyBundle: 3, bundleCoins: 900, freezeSeconds: 10 },
  startingBoosters: { hint: 2, shuffle: 1, freeze: 1, magnet: 1 },
  startingCoins: 300,
  ads: {
    interstitialFromLevel: 20,
    interstitialMinGapMs: 3 * 60 * 1000,
    rewardedDailyCapPerPlacement: 15,
    freeCoinsDailyCap: 5,
  },
};

export interface GameConfig {
  lives: { max: number; regenMinutes: number; refillCoins: number };
  rewards: { winCoins: number; tripleMultiplier: number; freeCoinsAd: number };
  continues: { seconds: number; adSeconds: number; coinCosts: number[] };
  boosters: { buyBundle: number; bundleCoins: number; freezeSeconds: number };
  startingBoosters: { hint: number; shuffle: number; freeze: number; magnet: number };
  startingCoins: number;
  ads: { interstitialFromLevel: number; interstitialMinGapMs: number; rewardedDailyCapPerPlacement: number; freeCoinsDailyCap: number };
}

/** Links shown with the subscription, required by the stores. Fill in before release. */
export const LEGAL = { termsUrl: "", privacyUrl: "" };

export type BoosterId = "hint" | "shuffle" | "freeze" | "magnet";
export const BOOSTERS: BoosterId[] = ["hint", "shuffle", "freeze", "magnet"];

export type RewardedPlacement =
  | "continue"
  | "triple_coins"
  | "unlock_chain"
  | "free_coins"
  | "free_life"
  | "free_booster";

export interface ProductContents {
  coins?: number;
  removeAds?: boolean;
  boosters?: Partial<Record<BoosterId, number>>;
  unlimitedLivesMinutes?: number;
  cardPacks?: number;
  /** Unlocks the Gold track of the current Pantry Pass season. */
  passGold?: boolean;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  /** Display price; the real one comes from the store at runtime. */
  price: string;
  type: "consumable" | "non_consumable" | "subscription";
  oneTime?: boolean;
  tag?: string;
  contents: ProductContents;
}

const all = (n: number): Partial<Record<BoosterId, number>> => ({ hint: n, shuffle: n, freeze: n, magnet: n });

/** In-app purchase catalogue from the plan. Product ids must match App Store Connect and Google Play Console. */
export const PRODUCTS: Product[] = [
  {
    id: "remove_ads_starter",
    title: "No Ads + Starter",
    description: "No pop-up or banner ads, 2,500 coins, 3 of every booster, 1 hour unlimited lives",
    price: "$6.99",
    type: "non_consumable",
    tag: "BEST VALUE",
    contents: { removeAds: true, coins: 2500, boosters: all(3), unlimitedLivesMinutes: 60 },
  },
  {
    id: "remove_ads",
    title: "Remove Ads",
    description: "No pop-up or banner ads. Rewarded ads stay optional.",
    price: "$4.99",
    type: "non_consumable",
    contents: { removeAds: true },
  },
  {
    id: "starter_pack",
    title: "Starter Pack",
    description: "1,500 coins and 2 of every booster. One time only.",
    price: "$1.99",
    type: "consumable",
    oneTime: true,
    contents: { coins: 1500, boosters: all(2) },
  },
  { id: "coins_1000", title: "1,000 coins", description: "", price: "$1.99", type: "consumable", contents: { coins: 1000 } },
  { id: "coins_5500", title: "5,500 coins", description: "+10%", price: "$9.99", type: "consumable", tag: "POPULAR", contents: { coins: 5500 } },
  { id: "coins_12000", title: "12,000 coins", description: "+20%", price: "$19.99", type: "consumable", contents: { coins: 12000 } },
  {
    id: "pass_gold",
    title: "Pantry Pass Gold",
    description: "Unlock the Gold reward track for this month's season",
    price: "$7.99",
    type: "consumable",
    contents: { passGold: true },
  },
  {
    id: "club_monthly",
    title: "Pantry Club",
    description: "No ads, 300 coins and 1 hour of unlimited lives every day, Pass Gold included",
    price: "$9.99",
    type: "subscription",
    contents: {},
  },
  { id: "booster_chest", title: "Booster Chest", description: "5 of every booster", price: "$4.99", type: "consumable", contents: { boosters: all(5) } },
];
