import { PRODUCTS, type Product } from "../meta/config";

export type PurchaseResult = { ok: true; product: Product } | { ok: false; reason: "cancelled" | "failed" };

/**
 * Store boundary. Production: RevenueCat (Capacitor SDK) over StoreKit and
 * Google Play Billing, with server-side receipt validation, restore
 * purchases, and real localized prices from the store.
 */
export interface IapService {
  products(): Product[];
  purchase(id: string): Promise<PurchaseResult>;
  restore(): Promise<string[]>;
  /** When the Pantry Club subscription ends, per the store. null means the store can't say (test store). */
  subscriptionExpiry(): Promise<number | null>;
  /** The store's page for managing or cancelling subscriptions. */
  manageUrl(): Promise<string | null>;
}

/** Test store for development: confirms in a sheet, never charges. */
export class MockIapService implements IapService {
  constructor(private root: HTMLElement) {}

  products(): Product[] {
    return PRODUCTS;
  }

  purchase(id: string): Promise<PurchaseResult> {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product) return Promise.resolve({ ok: false, reason: "failed" });
    return new Promise((resolve) => {
      const el = document.createElement("div");
      el.className = "fake-ad";
      el.innerHTML = `<div class="fake-ad-card"><span class="adt">TEST PURCHASE</span><b>${product.title}</b>
        <p>${product.description || "Coins pack"}</p><p class="muted">${product.price}${product.type === "subscription" ? " / month" : ""} · no money is charged in test mode</p>
        <button class="btn green iap-buy">Buy</button><button class="linkbtn iap-cancel">Cancel</button></div>`;
      this.root.appendChild(el);
      const done = (r: PurchaseResult) => {
        el.remove();
        resolve(r);
      };
      el.querySelector<HTMLButtonElement>(".iap-buy")!.onclick = () => done({ ok: true, product });
      el.querySelector<HTMLButtonElement>(".iap-cancel")!.onclick = () => done({ ok: false, reason: "cancelled" });
    });
  }

  async restore(): Promise<string[]> {
    return [];
  }

  async subscriptionExpiry(): Promise<number | null> {
    return null;
  }

  async manageUrl(): Promise<string | null> {
    return null;
  }
}
