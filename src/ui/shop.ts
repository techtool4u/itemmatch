import { CONFIG, type Product } from "../meta/config";
import { grant } from "../meta/economy";
import type { App } from "./app";
import { el, fmtNum, icon } from "./dom";
import { openClub } from "./club";
import { restorePurchases } from "./settings";

const art: Record<string, string> = {
  remove_ads: "noads",
  starter_pack: "gift",
  coins_1000: "coin",
  coins_5500: "pile",
  coins_12000: "pile",
  booster_chest: "chest",
};

function owned(app: App, p: Product): boolean {
  return (p.type === "non_consumable" || !!p.oneTime) && app.data.ownedProducts.includes(p.id);
}

async function buy(app: App, p: Product, refresh: () => void): Promise<void> {
  if (owned(app, p)) return;
  const r = await app.iap.purchase(p.id);
  if (!r.ok) return;
  app.update((s) => ({ ...grant(s, p.contents, app.now()), ownedProducts: [...new Set([...s.ownedProducts, p.id])] }));
  app.fx("coin", "success");
  app.analytics.log("iap_purchase", { product: p.id });
  app.toast(`${p.title} added!`);
  refresh();
}

/** Shop sheet: Remove Ads bundle as the hero, coin packs, boosters, and free coins for an ad. */
export function openShop(app: App): void {
  const wrap = el("div", "dim shopdim");
  const sheet = el("div", "scr shopscr sheet");
  wrap.appendChild(sheet);
  app.root.appendChild(wrap);

  const close = () => wrap.remove();
  const priceBtn = (p: Product) =>
    owned(app, p) ? `<span class="price owned">Owned</span>` : `<button class="price" data-buy="${p.id}">${p.price}</button>`;

  const render = () => {
    const P = Object.fromEntries(app.iap.products().map((p) => [p.id, p]));
    const hero = P["remove_ads_starter"];
    const coins = ["coins_1000", "coins_5500", "coins_12000"].map((id) => P[id]);
    sheet.innerHTML = `
      <div class="tophud spread"><button class="rbtn red" data-act="close" aria-label="Close">${icon("x")}</button><div class="ttl">Shop</div>${app.coinChip(false)}</div>
      <div class="shopbody">
        ${
          owned(app, hero)
            ? ""
            : `<div class="hero"><span class="ptag big">${hero.tag}</span><div class="heroart">${icon("noads", "ha1")}${icon("pile", "ha2")}${icon("chest", "ha3")}</div>
          <div class="herotxt"><b>${hero.title}</b><small>${hero.description}</small></div><button class="price wide" data-buy="${hero.id}">${hero.price}</button></div>`
        }
        <div class="packs">${coins
          .map(
            (p) => `<div class="pack">${p.tag ? `<span class="ptag">${p.tag}</span>` : ""}${icon(art[p.id], "pki")}<b>${fmtNum(p.contents.coins ?? 0)}</b><small>${p.description}</small>${priceBtn(p)}</div>`,
          )
          .join("")}</div>
        <div class="row2">${["remove_ads", "booster_chest"]
          .map((id) => P[id])
          .map((p) => `<div class="rowc">${icon(art[p.id], "rci")}<b>${p.title}</b>${priceBtn(p)}</div>`)
          .join("")}</div>
        ${owned(app, P["starter_pack"]) ? "" : `<div class="freec">${icon("gift", "rci")}<b>Starter Pack<small>1,500 coins + boosters · once</small></b>${priceBtn(P["starter_pack"])}</div>`}
        <button class="freec clubrow" data-act="club">${icon("star", "rci")}<b>Pantry Club<small>No ads, daily coins and lives, Pass Gold</small></b><span class="price gold">${app.iap.products().find((x) => x.id === "club_monthly")?.price ?? "$9.99"}/mo</span></button>
        <div class="freec">${icon("coin", "rci")}<b>Free ${CONFIG.rewards.freeCoinsAd} coins</b><button class="price ad" data-act="free"><span class="adb">AD</span>Watch</button></div>
        <button class="linkbtn" data-act="restore">Restore purchases</button>
      </div>`;
  };

  sheet.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    const id = t.closest<HTMLElement>("[data-buy]")?.dataset.buy;
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (id) {
      const p = app.iap.products().find((x) => x.id === id);
      if (p) await buy(app, p, render);
    } else if (act === "close") close();
    else if (act === "free") {
      await app.freeCoins();
      render();
    } else if (act === "restore") {
      await restorePurchases(app);
      render();
    } else if (act === "club") {
      close();
      openClub(app);
    }
  });
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  render();
}
