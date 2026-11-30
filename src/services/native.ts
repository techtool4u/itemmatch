import { Capacitor } from "@capacitor/core";
import { AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize } from "@capacitor-community/admob";
import { PRODUCT_CATEGORY, Purchases } from "@revenuecat/purchases-capacitor";
import { PRODUCTS, type Product, type RewardedPlacement } from "../meta/config";
import type { AdService } from "./ads";
import type { IapService, PurchaseResult } from "./iap";

const platform = Capacitor.getPlatform() as "ios" | "android" | "web";
const env = import.meta.env;

/**
 * Ad unit ids. Without your own ids in the environment, Google's public test
 * units are used, which always serve test ads and never pay out. Set
 * VITE_ADMOB_{IOS,ANDROID}_{BANNER,INTERSTITIAL,REWARDED} for the store build.
 */
const TEST_UNITS = {
  ios: { banner: "ca-app-pub-3940256099942544/2934735716", interstitial: "ca-app-pub-3940256099942544/4411468910", rewarded: "ca-app-pub-3940256099942544/1712485313" },
  android: { banner: "ca-app-pub-3940256099942544/6300978111", interstitial: "ca-app-pub-3940256099942544/1033173712", rewarded: "ca-app-pub-3940256099942544/5224354917" },
};

function unit(kind: "banner" | "interstitial" | "rewarded"): { adId: string; isTesting: boolean } {
  const p = platform === "ios" ? "IOS" : "ANDROID";
  const own = env[`VITE_ADMOB_${p}_${kind.toUpperCase()}`] as string | undefined;
  const test = TEST_UNITS[platform === "ios" ? "ios" : "android"][kind];
  return own ? { adId: own, isTesting: false } : { adId: test, isTesting: true };
}

/** AdMob through @capacitor-community/admob, with Google UMP consent and Apple ATT asked before the first ad. */
export class AdMobService implements AdService {
  private ready: Promise<boolean>;
  private bannerShown = false;
  private wantBanner = false;

  constructor() {
    this.ready = this.init();
  }

  private async init(): Promise<boolean> {
    try {
      await AdMob.initialize({ initializeForTesting: unit("rewarded").isTesting });
      if (platform === "ios") {
        const { status } = await AdMob.trackingAuthorizationStatus();
        if (status === "notDetermined") await AdMob.requestTrackingAuthorization();
      }
      let consent = await AdMob.requestConsentInfo();
      if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
        consent = await AdMob.showConsentForm();
      }
      void this.preload();
      return consent.canRequestAds;
    } catch (e) {
      console.warn("AdMob init failed", e);
      return false;
    }
  }

  private rewardedLoaded = false;
  private interstitialLoaded = false;

  private async preload(): Promise<void> {
    try {
      if (!this.rewardedLoaded) {
        await AdMob.prepareRewardVideoAd(unit("rewarded"));
        this.rewardedLoaded = true;
      }
    } catch {
      /* no fill: try again next time */
    }
    try {
      if (!this.interstitialLoaded) {
        await AdMob.prepareInterstitial(unit("interstitial"));
        this.interstitialLoaded = true;
      }
    } catch {
      /* no fill */
    }
  }

  async showRewarded(_placement: RewardedPlacement): Promise<boolean> {
    if (!(await this.ready)) return false;
    try {
      if (!this.rewardedLoaded) await AdMob.prepareRewardVideoAd(unit("rewarded"));
      this.rewardedLoaded = false;
      const reward = await AdMob.showRewardVideoAd();
      return !!reward && reward.amount > 0;
    } catch {
      return false;
    } finally {
      void this.preload();
    }
  }

  async showInterstitial(_placement: string): Promise<void> {
    if (!(await this.ready)) return;
    try {
      if (!this.interstitialLoaded) await AdMob.prepareInterstitial(unit("interstitial"));
      this.interstitialLoaded = false;
      await AdMob.showInterstitial();
    } catch {
      /* skip silently: the player never waits on a failed ad */
    } finally {
      void this.preload();
    }
  }

  showBanner(): void {
    this.wantBanner = true;
    void this.ready.then(async (ok) => {
      if (!ok || !this.wantBanner) return;
      try {
        if (this.bannerShown) await AdMob.resumeBanner();
        else await AdMob.showBanner({ ...unit("banner"), adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER });
        this.bannerShown = true;
      } catch {
        /* no fill */
      }
    });
  }

  async showPrivacyOptions(): Promise<void> {
    try {
      await AdMob.showPrivacyOptionsForm();
    } catch {
      /* not required in this region */
    }
  }

  hideBanner(): void {
    this.wantBanner = false;
    if (this.bannerShown) void AdMob.hideBanner().catch(() => undefined);
  }
}

/**
 * Purchases through RevenueCat, which wraps StoreKit and Google Play Billing
 * and validates receipts on its servers. Needs VITE_REVENUECAT_IOS_KEY and
 * VITE_REVENUECAT_ANDROID_KEY (public SDK keys) at build time.
 */
export class RevenueCatService implements IapService {
  private prices = new Map<string, string>();
  private store = new Map<string, unknown>();
  private configured: Promise<boolean>;

  constructor() {
    this.configured = this.init();
  }

  static hasKey(): boolean {
    return !!(platform === "ios" ? env.VITE_REVENUECAT_IOS_KEY : env.VITE_REVENUECAT_ANDROID_KEY);
  }

  private async init(): Promise<boolean> {
    try {
      const apiKey = (platform === "ios" ? env.VITE_REVENUECAT_IOS_KEY : env.VITE_REVENUECAT_ANDROID_KEY) as string;
      await Purchases.configure({ apiKey });
      const { products } = await Purchases.getProducts({
        productIdentifiers: PRODUCTS.map((p) => p.id),
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      for (const p of products) {
        this.prices.set(p.identifier, p.priceString);
        this.store.set(p.identifier, p);
      }
      return true;
    } catch (e) {
      console.warn("RevenueCat init failed", e);
      return false;
    }
  }

  /** Catalogue with real, localized store prices once they've loaded. */
  products(): Product[] {
    return PRODUCTS.map((p) => ({ ...p, price: this.prices.get(p.id) ?? p.price }));
  }

  async purchase(id: string): Promise<PurchaseResult> {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product || !(await this.configured)) return { ok: false, reason: "failed" };
    const storeProduct = this.store.get(id);
    if (!storeProduct) return { ok: false, reason: "failed" };
    try {
      await Purchases.purchaseStoreProduct({ product: storeProduct as never });
      return { ok: true, product: { ...product, price: this.prices.get(id) ?? product.price } };
    } catch (e) {
      const cancelled = !!(e as { userCancelled?: boolean }).userCancelled;
      return { ok: false, reason: cancelled ? "cancelled" : "failed" };
    }
  }

  /** Non-consumables the player already owns (Remove Ads, the bundle), for reinstall or a new phone. */
  async restore(): Promise<string[]> {
    if (!(await this.configured)) return [];
    try {
      const { customerInfo } = await Purchases.restorePurchases();
      const owned = new Set(customerInfo.nonSubscriptionTransactions.map((t) => t.productIdentifier));
      return PRODUCTS.filter((p) => p.type === "non_consumable" && owned.has(p.id)).map((p) => p.id);
    } catch {
      return [];
    }
  }
}

export const isNative = () => Capacitor.isNativePlatform();
