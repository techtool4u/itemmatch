import { grant } from "../meta/economy";
import { RACE, isOver, joinRace, place, raceEnds, raceReward, standings, weekEnd, weekId } from "../meta/race";
import type { App } from "./app";
import { el, fmtWait, icon } from "./dom";
import { rewardBadge } from "./pass";

const ordinal = (n: number) => ["1st", "2nd", "3rd", "4th", "5th"][n - 1] ?? `${n}th`;

/** Is there a race result waiting to be claimed? Used for the home badge. */
export function raceNeedsAttention(app: App): boolean {
  const r = app.data.race;
  return !!r && !r.claimed && isOver(r, app.now());
}

export function openRace(app: App): void {
  const wrap = el("div", "dim shopdim");
  const sheet = el("div", "scr passscr sheet");
  wrap.appendChild(sheet);
  app.root.appendChild(wrap);
  const close = () => {
    wrap.remove();
    app.refreshHud();
  };

  const render = () => {
    const now = app.now();
    const r = app.data.race;
    const header = `<div class="tophud spread"><button class="rbtn red" data-act="close" aria-label="Close">${icon("x")}</button><div class="ttl">Weekly Race</div><span style="width:40px"></span></div>`;
    const rewards = [1, 2, 3].map((n) => {
      const b = rewardBadge(raceReward(n));
      return `<div class="rprize">${ordinal(n)}<span>${icon(b.art, "tiny")} ${raceReward(n).coins} coins${raceReward(n).cardPacks ? ` + ${raceReward(n).cardPacks} pack${raceReward(n).cardPacks! > 1 ? "s" : ""}` : ""}</span></div>`;
    }).join("");
    const note = `<p class="legal">Your rivals are the other shops on the street. They're game characters, not real players, and each one keeps its own pace through the week.</p>`;

    if (app.data.level < RACE.unlockLevel) {
      sheet.innerHTML = `${header}<div class="shopbody center">${icon("trophy", "bigicon")}<p class="ptxt dark">The Weekly Race opens at level ${RACE.unlockLevel}.</p>${note}</div>`;
      return;
    }
    const canJoin = !r || (r.claimed && r.week !== weekId(now));
    if (canJoin) {
      sheet.innerHTML = `${header}<div class="shopbody center">${icon("trophy", "bigicon")}
        <p class="ptxt dark">Be the first of five shops to win <b>${RACE.target} levels</b> before the week ends.</p>
        <div class="rprizes">${rewards}</div>
        <button class="btn green" data-act="join">Join this week's race</button>
        <p class="legal">Ends in ${fmtWait(weekEnd(now) - now)}.</p>${note}</div>`;
      return;
    }
    if (r!.claimed) {
      sheet.innerHTML = `${header}<div class="shopbody center">${icon("trophy", "bigicon")}<p class="ptxt dark">You finished ${ordinal(place(r!, now))} this week. The next race opens on Monday.</p>${note}</div>`;
      return;
    }
    const over = isOver(r!, now);
    const myPlace = place(r!, now);
    const rows = standings(r!, now)
      .map(
        (s, i) => `<div class="rrow${s.you ? " you" : ""}"><b class="rpos">${i + 1}</b>${icon(s.art, "rci")}<div class="rname"><span>${s.name}</span>
          <div class="bar"><i style="width:${(s.wins / RACE.target) * 100}%"></i></div></div><b class="rwins">${s.finishedAt ? "🏁" : `${s.wins}/${RACE.target}`}</b></div>`,
      )
      .join("");
    const reward = raceReward(myPlace);
    sheet.innerHTML = `${header}<div class="shopbody">
      <p class="ptxt dark center">${over ? `Race over! You came <b>${ordinal(myPlace)}</b>.` : `Win levels to move up. Ends in ${fmtWait(raceEnds(r!) - now)}.`}</p>
      <div class="rlist">${rows}</div>
      ${over ? `<button class="btn green" data-act="claim">${reward.coins ? `Claim ${reward.coins} coins${reward.cardPacks ? ` + ${reward.cardPacks} pack${reward.cardPacks > 1 ? "s" : ""}` : ""}` : "OK"}</button>` : `<div class="rprizes">${rewards}</div>`}
      ${note}</div>`;
  };

  sheet.addEventListener("click", (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "close") close();
    else if (act === "join") {
      app.update((s) => ({ ...s, race: joinRace(app.now()) }));
      app.analytics.log("race_join", {});
      app.fx("tap", "light");
      render();
    } else if (act === "claim") {
      const r = app.data.race!;
      const p = place(r, app.now());
      app.update((s) => grant({ ...s, race: { ...r, claimed: true } }, raceReward(p), app.now()));
      app.analytics.log("race_finish", { place: p });
      app.fx("win", "success");
      render();
    }
  });
  wrap.addEventListener("click", (e) => e.target === wrap && close());
  render();
}
