import { MASCOT_SVG } from "../art/sprites";
import { canShowInterstitial, canShowRewarded, recordRewarded, showsBanner } from "../meta/adPolicy";
import { CONFIG, type BoosterId, type RewardedPlacement } from "../meta/config";
import {
  addLives,
  canPlay,
  grant,
  hasUnlimitedLives,
  nextLifeIn,
  adFree,
  spendCoins,
  tickLives,
  type SaveData,
} from "../meta/economy";
import { load, save } from "../meta/storage";
import { CLUB, clubActive, dailyGift, dailyGiftDue, dayOf } from "../meta/club";
import { pickSave } from "../meta/cloud";
import { applyOverrides } from "../meta/remoteConfig";
import { setSaveListener } from "../meta/storage";
import { NoBackend, type Backend } from "../services/firebase";
import { openClub } from "./club";
import { openRace, raceNeedsAttention } from "./race";
import { claimableCount, currentPass } from "../meta/pass";
import type { AdService } from "../services/ads";
import { Haptic, Sound, type Buzz, type Sfx } from "../services/feedback";
import type { IapService } from "../services/iap";
import { openAlbum } from "./cards";
import { el, fmtNum, fmtWait, icon, wait } from "./dom";
import { GameScreen } from "./game";
import { openPass } from "./pass";
import { openSettings } from "./settings";
import { openShop } from "./shop";

export interface ModalButton {
  label: string;
  cls?: string;
  ad?: boolean;
  onClick: () => void | Promise<void>;
}

export class App {
  data: SaveData;
  private screen: HTMLElement | null = null;
  private modalEl: HTMLElement | null = null;
  private hudTimer = 0;
  game: GameScreen | null = null;
  readonly sound = new Sound();
  readonly haptic = new Haptic();

  constructor(
    readonly root: HTMLElement,
    readonly ads: AdService,
    readonly iap: IapService,
    readonly native = false,
    readonly analytics: Backend = new NoBackend(),
  ) {
    this.data = load(Date.now());
    this.applySettings();
    // Any button press gets a soft click.
    root.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("button")) this.fx("tap");
    });
    const jump = Number(new URLSearchParams(location.search).get("level"));
    if (jump > 0) this.data = { ...this.data, level: Math.floor(jump) };
    // Cloud save: push at most every 15 seconds, and right away when the app goes to the background.
    setSaveListener(() => this.scheduleCloudSave());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.flushCloudSave();
    });
  }

  private cloudTimer = 0;
  private scheduleCloudSave(): void {
    if (!this.analytics.enabled || this.cloudTimer) return;
    this.cloudTimer = window.setTimeout(() => this.flushCloudSave(), 15000);
  }

  private flushCloudSave(): void {
    window.clearTimeout(this.cloudTimer);
    this.cloudTimer = 0;
    if (this.analytics.enabled) void this.analytics.saveCloud(this.data);
  }

  /** Remote config, subscription status and cloud save, done while the loading screen shows. */
  async startup(): Promise<void> {
    const cfg = await withTimeout(this.analytics.fetchConfig(), 4000);
    if (cfg) applyOverrides(cfg);
    await this.syncClub();
    const cloud = await withTimeout(this.analytics.loadCloud(), 4000);
    if (cloud && pickSave(this.data, cloud) === "cloud") this.adoptSave(cloud);
  }

  /** Replace this phone's progress with a save from the cloud. */
  adoptSave(cloud: SaveData): void {
    this.data = { ...load(this.now()), ...cloud };
    save(this.data);
    this.applySettings();
  }

  async syncClub(): Promise<void> {
    const expiry = await withTimeout(this.iap.subscriptionExpiry(), 4000);
    if (expiry !== null && expiry !== undefined && expiry !== this.data.club.activeUntil) {
      this.update((s) => ({ ...s, club: { ...s.club, activeUntil: expiry } }));
    }
  }

  /** Buy Pantry Club. The test store has no renewal, so it grants one period. */
  async buyClub(): Promise<boolean> {
    const r = await this.iap.purchase(CLUB.productId);
    if (!r.ok) return false;
    const expiry = await this.iap.subscriptionExpiry();
    const until = expiry ?? this.now() + CLUB.testPeriodDays * 86400000;
    this.update((s) => ({ ...s, club: { ...s.club, activeUntil: until } }));
    this.analytics.log("club_subscribe", {});
    this.fx("unlock", "success");
    this.toast("Welcome to Pantry Club!");
    this.claimClubGift();
    return true;
  }

  /** Pantry Club daily gift, given automatically on the home screen. */
  claimClubGift(): void {
    if (!dailyGiftDue(this.data.club, this.now())) return;
    this.update((s) => grant({ ...s, club: { ...s.club, lastDaily: dayOf(this.now()) } }, dailyGift, this.now()));
    this.toast(`Club gift: +${CLUB.dailyCoins} coins and ${CLUB.dailyUnlimitedLivesMinutes} min unlimited lives`);
  }

  now(): number {
    return Date.now();
  }

  applySettings(): void {
    this.sound.sfxOn = this.data.settings.sound;
    this.sound.setMusic(this.data.settings.music);
    this.haptic.on = this.data.settings.haptics;
  }

  /** Play a sound and, if given, a vibration. */
  fx(sfx: Sfx, buzz?: Buzz): void {
    this.sound.play(sfx);
    if (buzz) this.haptic.buzz(buzz);
  }

  /** Apply a change to the save. A null result means "not allowed" (e.g. not enough coins). */
  update(fn: (s: SaveData) => SaveData | null): boolean {
    const res = fn(tickLives(this.data, this.now()));
    if (!res) return false;
    const next = { ...res, savedAt: this.now() };
    this.data = next;
    save(next);
    this.refreshHud();
    return true;
  }

  // ---------- screens ----------
  private mount(node: HTMLElement): void {
    this.closeModal();
    this.game?.destroy();
    this.game = null;
    this.screen?.remove();
    this.screen = node;
    this.root.appendChild(node);
    // The banner lives on the home screen only.
    if (node.classList.contains("home") && showsBanner(this.data, this.now())) this.ads.showBanner();
    else this.ads.hideBanner();
  }

  async showLoading(): Promise<void> {
    const s = el("section", "scr loadscr");
    s.innerHTML = `<div class="rays"></div><div class="logo"><span>Pantry</span><span class="pop">Pop!</span></div>
      <div class="mwrap">${MASCOT_SVG}${icon("soda", "fl f1")}${icon("bear", "fl f2")}${icon("lollyP", "fl f3")}${icon("gift", "fl f4")}</div>
      <div class="loadbar"><i></i></div><div class="loadtxt">Stocking the shelves…</div>`;
    this.mount(s);
    await Promise.all([wait(1100), this.startup().catch(() => undefined)]);
    this.showHome();
  }

  showHome(): void {
    const s = el("section", "scr home");
    const lvl = this.data.level;
    s.innerHTML = `
      <div class="tophud spread"><button class="rbtn plain" data-act="settings" aria-label="Settings">${icon("gear")}</button>${this.livesChip()}${this.coinChip(true)}<button class="rbtn green" data-act="shop" aria-label="Shop">${icon("cart")}</button></div>
      <div class="homemid">
        <div class="side l">
          <button class="ev" data-act="pass">${icon("ticket", "evi")}<small>Pass</small><span class="evb" data-badge="pass" hidden></span></button>
          <button class="ev" data-act="race">${icon("trophy", "evi")}<small>Race</small><span class="evb" data-badge="race" hidden>!</span></button>
          <button class="ev" data-act="freecoins">${icon("coin", "evi")}<small>Free</small><span class="evb">AD</span></button>
        </div>
        <div class="side r">
          <button class="ev" data-act="cards">${icon("cards", "evi")}<small>Cards</small><span class="evb" data-badge="cards" hidden></span></button>
          <button class="ev${clubActive(this.data.club, this.now()) ? " member" : ""}" data-act="club">${icon("star", "evi")}<small>Club</small></button>
          ${adFree(this.data, this.now()) ? "" : `<button class="ev" data-act="shop">${icon("noads", "evi")}<small>No ads</small><span class="evb">%</span></button>`}
        </div>
        <div class="shopsign">Pip's Corner Shop</div>
        <div class="mini-cab">${["soda", "milk", "canO", "juice"].map((k) => `<div class="comp"><div class="fr">${[0, 1, 2].map(() => `<span>${icon(k)}</span>`).join("")}</div></div>`).join("")}</div>
        <div class="homemascot">${MASCOT_SVG}</div>
      </div>
      <div class="lvcard"><div class="lvrow"><b>Level ${lvl}</b>${lvl % 5 === 0 ? '<span class="hardtag">HARD</span>' : ""}</div>
        <div class="dots">${[1, 2, 3, 4, 5].map((i) => `<i class="${i < (lvl % 5 || 5) ? "d" : i === (lvl % 5 || 5) ? "c" : ""}"></i>`).join("")}${icon("chest", "dchest")}</div></div>
      <div class="playwrap"><button class="btn green big" data-act="play">Play</button></div>
      <div class="banner"${showsBanner(this.data, this.now()) ? "" : " hidden"}>${this.native ? "" : '<span class="adt">Ad</span> Test banner · 320×50'}</div>`;
    s.addEventListener("click", (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
      if (act === "play") this.play(this.data.level);
      if (act === "shop") openShop(this);
      if (act === "freecoins") this.freeCoins();
      if (act === "lives") this.openLives();
      if (act === "pass") openPass(this);
      if (act === "cards") openAlbum(this);
      if (act === "settings") void openSettings(this);
      if (act === "race") openRace(this);
      if (act === "club") openClub(this);
    });
    this.mount(s);
    this.refreshHud();
    this.claimClubGift();
    window.clearInterval(this.hudTimer);
    this.hudTimer = window.setInterval(() => this.refreshHud(), 15000);
  }

  play(level: number): void {
    if (!canPlay(this.data, this.now())) {
      this.openLives();
      return;
    }
    const s = el("section", "scr store");
    this.mount(s);
    this.game = new GameScreen(this, s, level);
  }

  // ---------- HUD ----------
  livesChip(): string {
    const now = this.now();
    const t = tickLives(this.data, now);
    const label = hasUnlimitedLives(this.data, now)
      ? "∞"
      : t.lives >= CONFIG.lives.max
        ? `${t.lives}`
        : `${t.lives} · ${fmtWait(nextLifeIn(this.data, now))}`;
    return `<button class="chip" data-act="lives" data-hud="lives">${icon("heart", "ci")}<b>${label}</b></button>`;
  }

  coinChip(plus: boolean): string {
    return `<button class="chip" data-act="shop" data-hud="coins">${icon("coin", "ci")}<b>${fmtNum(this.data.coins)}</b>${plus ? "<span class=pl>+</span>" : ""}</button>`;
  }

  refreshHud(): void {
    this.root.querySelectorAll<HTMLElement>('[data-hud="coins"] b').forEach((b) => (b.textContent = fmtNum(this.data.coins)));
    const lives = this.root.querySelector<HTMLElement>('[data-hud="lives"]');
    if (lives) lives.outerHTML = this.livesChip();
    this.root.querySelectorAll<HTMLElement>(".banner").forEach((b) => (b.hidden = !showsBanner(this.data, this.now())));
    if (!showsBanner(this.data, this.now())) this.ads.hideBanner();
    const passN = claimableCount(currentPass(this.data.pass, this.now(), clubActive(this.data.club, this.now())));
    const cardsN = this.data.cards.packs;
    this.root.querySelectorAll<HTMLElement>('[data-badge="pass"]').forEach((b) => ((b.hidden = passN === 0), (b.textContent = String(passN))));
    this.root.querySelectorAll<HTMLElement>('[data-badge="race"]').forEach((b) => (b.hidden = !raceNeedsAttention(this)));
    this.root.querySelectorAll<HTMLElement>('[data-badge="cards"]').forEach((b) => ((b.hidden = cardsN === 0), (b.textContent = String(cardsN))));
    this.game?.refreshBoosters();
  }

  // ---------- modals ----------
  modal(opts: { title: string; tone?: "red" | "green"; body: string; buttons: ModalButton[]; dismissible?: boolean; cls?: string }): HTMLElement {
    this.closeModal();
    const wrap = el("div", "dim");
    const panel = el("div", `panel ${opts.cls ?? ""}`);
    panel.innerHTML = `<div class="ribbon ${opts.tone ?? "green"}">${opts.title}</div><div class="pbody">${opts.body}<div class="pbtns"></div></div>`;
    const btns = panel.querySelector<HTMLElement>(".pbtns")!;
    for (const b of opts.buttons) {
      const btn = el("button", b.cls ?? "btn green", `${b.ad ? '<span class="adb">AD</span>' : ""}${b.label}`);
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        try {
          await b.onClick();
        } finally {
          btn.disabled = false;
        }
      });
      btns.appendChild(btn);
    }
    if (opts.dismissible) {
      const x = el("button", "rbtn red closex", icon("x"));
      x.setAttribute("aria-label", "Close");
      x.onclick = () => this.closeModal();
      panel.appendChild(x);
      wrap.addEventListener("click", (e) => e.target === wrap && this.closeModal());
    }
    wrap.appendChild(panel);
    this.root.appendChild(wrap);
    this.modalEl = wrap;
    return panel;
  }

  closeModal(): void {
    this.modalEl?.remove();
    this.modalEl = null;
    this.game?.onModalClosed();
  }

  get modalOpen(): boolean {
    return !!this.modalEl;
  }

  toast(msg: string): void {
    const t = el("div", "toast", msg);
    this.root.appendChild(t);
    window.setTimeout(() => t.classList.add("out"), 1600);
    window.setTimeout(() => t.remove(), 2100);
  }

  // ---------- money flows ----------
  /** Show a rewarded ad if today's cap allows. Resolves true when the reward is earned. */
  async rewarded(placement: RewardedPlacement): Promise<boolean> {
    if (!canShowRewarded(this.data, placement, this.now())) {
      this.toast("No more videos today. Come back tomorrow!");
      return false;
    }
    const result = await this.ads.showRewarded(placement);
    this.analytics.log("ad_rewarded", { placement, result });
    if (result === "earned") {
      this.update((s) => recordRewarded(s, placement, this.now()));
      return true;
    }
    this.toast(result === "closed" ? "Watch to the end to get the reward" : "No video right now. Try again in a minute");
    return false;
  }

  async maybeInterstitial(levelPlayed: number, watchedRewarded: boolean): Promise<void> {
    if (!canShowInterstitial(this.data, levelPlayed, this.now(), watchedRewarded)) return;
    await this.ads.showInterstitial("level_end");
    this.update((s) => ({ ...s, lastInterstitialAt: this.now() }));
  }

  async freeCoins(): Promise<void> {
    if (await this.rewarded("free_coins")) {
      this.update((s) => ({ ...s, coins: s.coins + CONFIG.rewards.freeCoinsAd }));
      this.toast(`+${CONFIG.rewards.freeCoinsAd} coins`);
    }
  }

  openLives(): void {
    const now = this.now();
    const t = tickLives(this.data, now);
    const full = t.lives >= CONFIG.lives.max || hasUnlimitedLives(this.data, now);
    this.modal({
      title: full ? "Lives full" : t.lives === 0 ? "Out of lives" : "Lives",
      tone: full ? "green" : "red",
      dismissible: true,
      body: `${icon("heart", "bigicon")}<p class="ptxt">${full ? "You're ready to play!" : `<b>${t.lives}</b> of ${CONFIG.lives.max} lives.<br>Next life in ${fmtWait(nextLifeIn(this.data, now))}.`}</p>`,
      buttons: full
        ? [{ label: "OK", onClick: () => this.closeModal() }]
        : [
            {
              label: "+1 life",
              cls: "btn purple",
              ad: true,
              onClick: async () => {
                if (await this.rewarded("free_life")) {
                  this.update((s) => addLives(s, 1, this.now()));
                  this.closeModal();
                }
              },
            },
            {
              label: `Refill all · ${icon("coin", "bti")} ${fmtNum(CONFIG.lives.refillCoins)}`,
              onClick: () => {
                const ok = this.update((s) => {
                  const paid = spendCoins(s, CONFIG.lives.refillCoins);
                  return paid && addLives(paid, CONFIG.lives.max, this.now());
                });
                if (ok) this.closeModal();
                else this.notEnoughCoins();
              },
            },
          ],
    });
  }

  notEnoughCoins(): void {
    this.toast("Not enough coins");
    openShop(this);
  }

  openBoosterBuy(id: BoosterId, onDone: () => void): void {
    const names: Record<BoosterId, string> = { hint: "Hint", shuffle: "Shuffle", freeze: "Freeze", magnet: "Magnet" };
    const what: Record<BoosterId, string> = {
      hint: "Shows a good move.",
      shuffle: "Mixes the goods on the front rows.",
      freeze: `Stops the clock for ${CONFIG.boosters.freezeSeconds} seconds.`,
      magnet: "Pulls one full set of three off the shelves.",
    };
    const iconFor: Record<BoosterId, string> = { hint: "bulb", shuffle: "shuffle", freeze: "freeze", magnet: "magnet" };
    this.modal({
      title: names[id],
      dismissible: true,
      body: `${icon(iconFor[id], "bigicon")}<p class="ptxt">${what[id]}</p>`,
      buttons: [
        {
          label: `Get 1 free`,
          cls: "btn purple",
          ad: true,
          onClick: async () => {
            if (await this.rewarded("free_booster")) {
              this.update((s) => grant(s, { boosters: { [id]: 1 } }, this.now()));
              this.closeModal();
              onDone();
            }
          },
        },
        {
          label: `Buy ${CONFIG.boosters.buyBundle} · ${icon("coin", "bti")} ${fmtNum(CONFIG.boosters.bundleCoins)}`,
          onClick: () => {
            const ok = this.update((s) => {
              const paid = spendCoins(s, CONFIG.boosters.bundleCoins);
              return paid && grant(paid, { boosters: { [id]: CONFIG.boosters.buyBundle } }, this.now());
            });
            if (ok) {
              this.closeModal();
              onDone();
            } else this.notEnoughCoins();
          },
        },
      ],
    });
  }
}

/** Resolve to null if a promise takes too long, so startup never hangs on the network. */
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p.catch(() => null), new Promise<null>((r) => window.setTimeout(() => r(null), ms))]);
}
