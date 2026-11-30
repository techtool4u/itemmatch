import { CLUB, CLUB_PERKS, clubActive } from "../meta/club";
import { LEGAL } from "../meta/config";
import type { App } from "./app";
import { el, icon } from "./dom";
import { restorePurchases } from "./settings";

/**
 * Pantry Club sheet. Shows the price, period and auto-renew terms before the
 * buy button, plus restore, manage and legal links, as App Store and Google Play require.
 */
export function openClub(app: App): void {
  const wrap = el("div", "dim shopdim");
  const sheet = el("div", "scr shopscr sheet");
  wrap.appendChild(sheet);
  app.root.appendChild(wrap);
  const close = () => {
    wrap.remove();
    // Redraw home so member perks (no "No ads" offer, no banner) show straight away.
    if (!app.game) app.showHome();
    else app.refreshHud();
  };

  const render = async () => {
    const product = app.iap.products().find((p) => p.id === CLUB.productId)!;
    const active = clubActive(app.data.club, app.now());
    const until = new Date(app.data.club.activeUntil).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    const links = [LEGAL.termsUrl && `<a href="${LEGAL.termsUrl}" target="_blank" rel="noopener">Terms of Use</a>`, LEGAL.privacyUrl && `<a href="${LEGAL.privacyUrl}" target="_blank" rel="noopener">Privacy Policy</a>`]
      .filter(Boolean)
      .join(" · ");
    sheet.innerHTML = `
      <div class="tophud spread"><button class="rbtn red" data-act="close" aria-label="Close">${icon("x")}</button><div class="ttl">Pantry Club</div><span style="width:40px"></span></div>
      <div class="shopbody">
        <div class="hero club"><div class="heroart">${icon("star", "ha2")}</div>
          <div class="herotxt"><b>${active ? "You're a member!" : "Join Pantry Club"}</b><small>${active ? `Renews or ends on ${until}` : `${product.price} per month`}</small></div></div>
        <ul class="perks">${CLUB_PERKS.map((p) => `<li>${icon("check", "tiny")}<span>${p}</span></li>`).join("")}</ul>
        ${
          active
            ? `<button class="btn plainbtn" data-act="manage">Manage subscription</button>`
            : `<button class="btn gold" data-act="buy">Subscribe · ${product.price}/month</button>`
        }
        <p class="legal">Pantry Club renews automatically every month at ${product.price} until you cancel. Payment is charged to your App Store or Google Play account. Cancel any time in your store account settings, at least 24 hours before the end of the current period. Rewarded videos stay optional for members.</p>
        ${links ? `<p class="legal">${links}</p>` : ""}
        <button class="linkbtn" data-act="restore">Restore purchases</button>
      </div>`;
  };

  sheet.addEventListener("click", async (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "close") close();
    else if (act === "buy") {
      if (await app.buyClub()) void render();
    } else if (act === "manage") {
      const url = await app.iap.manageUrl();
      if (url) window.open(url, "_blank");
      else app.toast("Manage it in your App Store or Google Play subscriptions");
    } else if (act === "restore") {
      await restorePurchases(app);
      void render();
    }
  });
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  void render();
}
