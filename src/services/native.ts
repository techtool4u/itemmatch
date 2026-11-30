import { Capacitor } from "@capacitor/core";
import { AdMob, AdmobConsentStatus, BannerAdPosition, BannerAdSize, InterstitialAdPluginEvents, RewardAdPluginEvents } from "@capacitor-community/admob";
import type { PluginListenerHandle } from "@capacitor/core";
import { PRODUCT_CATEGORY, Purchases } from "@revenuecat/purchases-capacitor";
import { CLUB } from "../meta/club";
import { PRODUCTS, type Product, type RewardedPlacement } from "../meta/config";
import type { AdService, RewardResult } from "./ads";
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

/** Plugin errors are plain objects; log them readably instead of as "[object Object]". */
function logAdError(what: string, e: unknown): void {
  const err = e as { code?: unknown; message?: unknown; errorMessage?: unknown };
  console.warn(`AdMob ${what} failed: code=${String(err?.code ?? "?")} message=${String(err?.message ?? err?.errorMessage ?? JSON.stringify(e))}`);
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => window.setTimeout(() => reject({ code: "timeout", message: `no response in ${ms}ms` }), ms))]);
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
      logAdError("init", e);
      return false;
    }
  }

  private rewardedLoaded = false;
  private interstitialLoaded = false;
  private retryMs = 15000;
  private retryTimer = 0;

  private async preload(): Promise<void> {
    let failed = false;
    if (!this.rewardedLoaded) {
      try {
        await AdMob.prepareRewardVideoAd(unit("rewarded"));
        this.rewardedLoaded = true;
      } catch (e) {
        failed = true;
        logAdError("rewarded load", e);
      }
    }
    if (!this.interstitialLoaded) {
      try {
        await AdMob.prepareInterstitial(unit("interstitial"));
        this.interstitialLoaded = true;
      } catch (e) {
        failed = true;
        logAdError("interstitial load", e);
      }
    }
    // No fill or no network: try again later, backing off up to 4 minutes.
    window.clearTimeout(this.retryTimer);
    if (failed) {
      this.retryTimer = window.setTimeout(() => void this.preload(), this.retryMs);
      this.retryMs = Math.min(this.retryMs * 2, 240000);
    } else this.retryMs = 15000;
  }

  async showRewarded(_placement: RewardedPlacement): Promise<RewardResult> {
    if (!(await this.ready)) return "unavailable";
    if (!this.rewardedLoaded) {
      try {
        await withTimeout(AdMob.prepareRewardVideoAd(unit("rewarded")), 8000);
      } catch (e) {
        logAdError("rewarded load", e);
        void this.preload();
        return "unavailable";
      }
    }
    this.rewardedLoaded = false;
    // The plugin's show call only settles when a reward is earned, so the
    // outcome comes from the Rewarded / Dismissed / FailedToShow events instead.
    const result = await new Promise<RewardResult>((resolve) => {
      let earned = false;
      let settled = false;
      const handles: Promise<PluginListenerHandle>[] = [];
      const finish = (r: RewardResult) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(safety);
        handles.forEach((h) => void h.then((x) => x.remove()));
        resolve(r);
      };
      handles.push(AdMob.addListener(RewardAdPluginEvents.Rewarded, () => (earned = true)));
      handles.push(AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish(earned ? "earned" : "closed")));
      handles.push(
        AdMob.addListener(RewardAdPluginEvents.FailedToShow, (e) => {
          logAdError("rewarded show", e);
          finish("unavailable");
        }),
      );
      // If no event ever arrives, don't leave the game waiting.
      const safety = window.setTimeout(() => finish(earned ? "earned" : "unavailable"), 180000);
      AdMob.showRewardVideoAd()
        .then((r) => {
          if (r && r.amount > 0) earned = true;
        })
        .catch((e) => {
          logAdError("rewarded show", e);
          finish("unavailable");
        });
    });
    void this.preload();
    return result;
  }

  async showInterstitial(_placement: string): Promise<void> {
    if (!(await this.ready) || !this.interstitialLoaded) {
      void this.preload();
      return;
    }
    this.interstitialLoaded = false;
    // Wait until the ad is closed so the next screen appears after it, not under it.
    await new Promise<void>((resolve) => {
      const handles: Promise<PluginListenerHandle>[] = [];
      const finish = () => {
        window.clearTimeout(safety);
        handles.forEach((h) => void h.then((x) => x.remove()));
        resolve();
      };
      handles.push(AdMob.addListener(InterstitialAdPluginEvents.Dismissed, finish));
      handles.push(AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, finish));
      const safety = window.setTimeout(finish, 120000);
      AdMob.showInterstitial().catch((e) => {
        logAdError("interstitial show", e);
        finish();
      });
    });
    void this.preload();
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
      const one = await Purchases.getProducts({
        productIdentifiers: PRODUCTS.filter((p) => p.type !== "subscription").map((p) => p.id),
        type: PRODUCT_CATEGORY.NON_SUBSCRIPTION,
      });
      const subs = await Purchases.getProducts({
        productIdentifiers: PRODUCTS.filter((p) => p.type === "subscription").map((p) => p.id),
        type: PRODUCT_CATEGORY.SUBSCRIPTION,
      });
      for (const p of [...one.products, ...subs.products]) {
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

  async subscriptionExpiry(): Promise<number | null> {
    if (!(await this.configured)) return null;
    try {
      const { customerInfo } = await Purchases.getCustomerInfo();
      const ent = customerInfo.entitlements.active[CLUB.entitlement];
      if (!ent) return 0;
      // Lifetime-style entitlements have no expiry; treat as a long period.
      return ent.expirationDate ? Date.parse(ent.expirationDate) : Date.now() + 365 * 86400000;
    } catch {
      return null;
    }
  }

  async manageUrl(): Promise<string | null> {
    if (!(await this.configured)) return null;
    try {
      const { customerInfo } = await Purchases.getCustomerInfo();
      return customerInfo.managementURL;
    } catch {
      return null;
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
