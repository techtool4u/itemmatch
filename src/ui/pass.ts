import { clubActive } from "../meta/club";
import { BOOSTERS } from "../meta/config";
import { grant } from "../meta/economy";
import { PASS, canClaim, currentPass, markClaimed, seasonEndsIn, tierReached, tierRewards, type PassReward } from "../meta/pass";
import type { App } from "./app";
import { el, fmtNum, icon } from "./dom";

const BOOSTER_ICON = { hint: "bulb", shuffle: "shuffle", freeze: "freeze", magnet: "magnet" } as const;

/** One icon and a short label for a reward. */
export function rewardBadge(r: PassReward): { art: string; label: string } {
  const kinds = [r.coins, r.boosters, r.cardPacks, r.unlimitedLivesMinutes].filter(Boolean).length;
  if (kinds > 1) return { art: "chest", label: "Big chest" };
  if (r.coins) return { art: r.coins >= 200 ? "pile" : "coin", label: fmtNum(r.coins) };
  if (r.cardPacks) return { art: "cards", label: r.cardPacks > 1 ? `${r.cardPacks} packs` : "Pack" };
  if (r.unlimitedLivesMinutes) return { art: "heart", label: `∞ ${r.unlimitedLivesMinutes}m` };
  const b = BOOSTERS.find((id) => r.boosters?.[id]);
  if (b) return { art: BOOSTER_ICON[b], label: `×${r.boosters![b]}` };
  return { art: "star", label: "" };
}

/** Pantry Pass sheet: ticket progress, 30 tiers with a free and a Gold reward each, and the Gold unlock. */
export function openPass(app: App): void {
  const wrap = el("div", "dim shopdim");
  const sheet = el("div", "scr passscr sheet");
  wrap.appendChild(sheet);
  app.root.appendChild(wrap);
  const close = () => {
    wrap.remove();
    app.refreshHud();
  };

  const render = () => {
    const p = currentPass(app.data.pass, app.now(), clubActive(app.data.club, app.now()));
    const reached = tierReached(p);
    const days = Math.max(1, Math.ceil(seasonEndsIn(app.now()) / 86400000));
    const intoTier = p.tickets - reached * PASS.ticketsPerTier;
    const product = app.iap.products().find((x) => x.id === PASS.goldProductId);
    const rows = Array.from({ length: PASS.tiers }, (_, i) => i + 1)
      .map((t) => {
        const { free, gold } = tierRewards(t);
        const cell = (r: PassReward, track: "free" | "gold") => {
          const b = rewardBadge(r);
          const claimed = track === "free" ? p.claimedFree.includes(t) : p.claimedGold.includes(t);
          const ready = canClaim(p, t, track);
          const locked = track === "gold" && !p.gold;
          return `<button class="rw ${track}${ready ? " ready" : ""}${claimed ? " done" : ""}" data-claim="${track}:${t}" ${ready ? "" : "disabled"}>
            ${icon(b.art, "rwi")}<b>${b.label}</b>${claimed ? `<span class="got">${icon("check")}</span>` : ""}${locked ? `<span class="lkb">${icon("lock")}</span>` : ""}</button>`;
        };
        const state = t <= reached ? "done" : t === reached + 1 ? "cur" : "";
        return `<div class="prow ${state}">${cell(free, "free")}<div class="lvn"><b>${t}</b></div>${cell(gold, "gold")}</div>`;
      })
      .join("");
    sheet.innerHTML = `
      <div class="tophud spread"><button class="rbtn red" data-act="close" aria-label="Close">${icon("x")}</button><div class="ttl">Pantry Pass</div><div class="chip"><b>${days}d left</b></div></div>
      <div class="passprog">${icon("ticket", "pi")}<div class="bar"><i style="width:${reached >= PASS.tiers ? 100 : (intoTier / PASS.ticketsPerTier) * 100}%"></i></div><b>${reached >= PASS.tiers ? "Max" : `${intoTier}/${PASS.ticketsPerTier}`}</b></div>
      <p class="passnote">Win levels to earn tickets: 1 plus your stars. Tier ${reached} of ${PASS.tiers}.</p>
      <div class="passhead"><span>FREE</span><span></span><span class="gold">GOLD</span></div>
      <div class="track">${rows}</div>
      ${p.gold ? "" : `<div class="passcta"><button class="btn gold" data-act="gold">Unlock Gold · ${product?.price ?? "$7.99"}</button><small>Gold rewards you've already reached unlock straight away.</small></div>`}`;
    // Start the list near the current tier.
    const cur = sheet.querySelector<HTMLElement>(".prow.cur") ?? sheet.querySelector<HTMLElement>(".prow.done:last-of-type");
    cur?.scrollIntoView({ block: "center" });
  };

  sheet.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    const claim = t.closest<HTMLElement>("[data-claim]")?.dataset.claim;
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (claim) {
      const [track, n] = claim.split(":") as ["free" | "gold", string];
      const tier = Number(n);
      const reward = tierRewards(tier)[track];
      const ok = app.update((s) => {
        const p = currentPass(s.pass, app.now(), clubActive(s.club, app.now()));
        if (!canClaim(p, tier, track)) return null;
        return { ...grant({ ...s, pass: markClaimed(p, tier, track) }, reward, app.now()) };
      });
      if (ok) {
        app.fx("coin", "light");
        app.toast(reward.cardPacks ? "Card pack added to your album!" : "Reward claimed!");
        render();
      }
    } else if (act === "close") close();
    else if (act === "gold") {
      const r = await app.iap.purchase(PASS.goldProductId);
      if (r.ok) {
        app.update((s) => grant(s, r.product.contents, app.now()));
        app.fx("unlock", "success");
        app.toast("Pantry Pass Gold unlocked!");
        render();
      }
    }
  });
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  render();
}
