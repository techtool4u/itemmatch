import type { RewardedPlacement } from "../meta/config";

/**
 * Ad network boundary. The game only talks to this interface.
 * Production: an AdMob (or AppLovin MAX) implementation via a Capacitor plugin,
 * with Google UMP consent and Apple ATT handled before the first request.
 */
/** How a rewarded ad ended. Only "earned" pays out. */
export type RewardResult = "earned" | "closed" | "unavailable";

export interface AdService {
  /** Always resolves, even when the ad fails to load or the player closes it early. */
  showRewarded(placement: RewardedPlacement): Promise<RewardResult>;
  showInterstitial(placement: string): Promise<void>;
  showBanner(): void;
  hideBanner(): void;
  /** Re-open the consent form (GDPR), where the network supports it. */
  showPrivacyOptions?(): Promise<void>;
}

/** Test ads for development: a fake full-screen ad with a countdown. No network calls. */
export class MockAdService implements AdService {
  constructor(private root: HTMLElement, private seconds = 3) {}

  async showRewarded(placement: RewardedPlacement): Promise<RewardResult> {
    return (await this.fakeAd(`Rewarded test ad · ${placement.replace("_", " ")}`, true)) ? "earned" : "closed";
  }

  async showInterstitial(placement: string): Promise<void> {
    await this.fakeAd(`Interstitial test ad · ${placement}`, false);
  }

  showBanner(): void {
    this.root.querySelectorAll<HTMLElement>(".banner").forEach((b) => (b.hidden = false));
  }

  hideBanner(): void {
    this.root.querySelectorAll<HTMLElement>(".banner").forEach((b) => (b.hidden = true));
  }

  private fakeAd(label: string, rewarded: boolean): Promise<boolean> {
    return new Promise((resolve) => {
      const el = document.createElement("div");
      el.className = "fake-ad";
      el.innerHTML = `<div class="fake-ad-card"><span class="adt">TEST AD</span><b>${label}</b>
        <p>A real ad plays here in the store build.</p><div class="fake-ad-count"></div>
        <button class="btn green fake-ad-claim" hidden>${rewarded ? "Claim reward" : "Close"}</button>
        ${rewarded ? '<button class="linkbtn fake-ad-skip">Skip (no reward)</button>' : ""}</div>`;
      this.root.appendChild(el);
      const count = el.querySelector<HTMLElement>(".fake-ad-count")!;
      const claim = el.querySelector<HTMLButtonElement>(".fake-ad-claim")!;
      let left = this.seconds;
      const tick = () => {
        count.textContent = left > 0 ? `${left}` : "";
        if (left <= 0) {
          claim.hidden = false;
          return;
        }
        left--;
        timer = window.setTimeout(tick, 1000);
      };
      let timer = window.setTimeout(tick, 0);
      const done = (ok: boolean) => {
        window.clearTimeout(timer);
        el.remove();
        resolve(ok);
      };
      claim.onclick = () => done(true);
      el.querySelector<HTMLButtonElement>(".fake-ad-skip")?.addEventListener("click", () => done(false));
    });
  }
}
