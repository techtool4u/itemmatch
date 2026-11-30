import { CARD_RULES, CARD_SETS, oddsPercent, openPack, pendingRewards, type CardDef } from "../meta/cards";
import { grant } from "../meta/economy";
import type { App } from "./app";
import { el, icon } from "./dom";

const stars = (n: number) => "★".repeat(n);

function cardHtml(c: CardDef, count: number, extra = ""): string {
  const owned = count > 0;
  return `<div class="card r${c.rarity}${owned ? "" : " missing"}">${icon(c.art, "cardart")}<span class="cname">${owned ? c.name : "?"}</span>
    <span class="cstars">${stars(c.rarity)}</span>${count > 1 ? `<span class="ccount">×${count}</span>` : ""}${extra}</div>`;
}

/** Give out rewards for finished sets and the finished album. */
function claimFinished(app: App): string[] {
  const { sets, album } = pendingRewards(app.data.cards);
  const msgs: string[] = [];
  for (const set of sets) {
    app.update((s) => grant({ ...s, cards: { ...s.cards, setsClaimed: [...s.cards.setsClaimed, set.id] } }, set.reward, app.now()));
    msgs.push(`${set.name} complete! +${set.reward.coins} coins and boosters`);
  }
  if (album) {
    app.update((s) => grant({ ...s, cards: { ...s.cards, albumClaimed: true } }, CARD_RULES.albumCompleteReward, app.now()));
    msgs.push(`Album complete! +${CARD_RULES.albumCompleteReward.coins} coins`);
  }
  return msgs;
}

/** Open one pack with a little reveal, then hand out any set rewards. */
export function revealPack(app: App, onDone?: () => void): void {
  const res = openPack(app.data.cards, Math.random);
  if (!res) return;
  app.update((s) => ({ ...s, cards: res.state, coins: s.coins + res.duplicateCoins }));
  app.fx("card", "success");
  const finished = claimFinished(app);
  app.modal({
    title: "Card pack!",
    cls: "packpanel",
    body: `<div class="packcards">${res.cards
      .map(({ card, isNew }, i) => `<div class="flip" style="animation-delay:${i * 0.18}s">${cardHtml(card, 1, isNew ? '<span class="cnew">NEW</span>' : "")}</div>`)
      .join("")}</div>
      ${res.duplicateCoins ? `<p class="ptxt small">Duplicates: +${res.duplicateCoins} coins</p>` : ""}
      ${finished.map((m) => `<p class="ptxt setdone">${icon("trophy", "tiny")} ${m}</p>`).join("")}`,
    buttons: [
      {
        label: "Nice!",
        onClick: () => {
          app.closeModal();
          onDone?.();
        },
      },
    ],
  });
}

/** Album sheet: unopened packs, the pack meter, four sets of six cards, and the published drop odds. */
export function openAlbum(app: App): void {
  const wrap = el("div", "dim shopdim");
  const sheet = el("div", "scr shopscr sheet");
  wrap.appendChild(sheet);
  app.root.appendChild(wrap);
  const close = () => {
    wrap.remove();
    app.refreshHud();
  };

  const render = () => {
    const c = app.data.cards;
    const total = CARD_SETS.reduce((n, s) => n + s.cards.length, 0);
    const have = CARD_SETS.reduce((n, s) => n + s.cards.filter((k) => c.owned[k.id]).length, 0);
    sheet.innerHTML = `
      <div class="tophud spread"><button class="rbtn red" data-act="close" aria-label="Close">${icon("x")}</button><div class="ttl">Card Album</div><div class="chip"><b>${have}/${total}</b></div></div>
      <div class="shopbody">
        <div class="packbar">${icon("cards", "rci")}<div><b>${c.packs} pack${c.packs === 1 ? "" : "s"} to open</b>
          <small>Next pack in ${CARD_RULES.winsPerPack - c.winsTowardPack} win${CARD_RULES.winsPerPack - c.winsTowardPack === 1 ? "" : "s"}</small></div>
          <button class="price" data-act="open" ${c.packs ? "" : "disabled"}>Open</button></div>
        ${CARD_SETS.map((set) => {
          const n = set.cards.filter((k) => c.owned[k.id]).length;
          const claimed = c.setsClaimed.includes(set.id);
          return `<section class="cset"><div class="csethead"><b>${set.name}</b><span>${claimed ? "Complete ✓" : `${n}/${set.cards.length} · reward ${set.reward.coins} coins + boosters`}</span></div>
            <div class="cgrid">${set.cards.map((k) => cardHtml(k, c.owned[k.id] ?? 0)).join("")}</div></section>`;
        }).join("")}
        <p class="odds">Each pack holds ${CARD_RULES.cardsPerPack} random cards. Chance per card: ${stars(1)} ${oddsPercent(1)}%, ${stars(2)} ${oddsPercent(2)}%, ${stars(3)} ${oddsPercent(3)}%. Duplicates turn into ${CARD_RULES.duplicateCoins} coins. Packs come from wins and the Pantry Pass and can't be bought.</p>
      </div>`;
  };

  sheet.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "close") close();
    if (act === "open") revealPack(app, render);
  });
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  render();
}
