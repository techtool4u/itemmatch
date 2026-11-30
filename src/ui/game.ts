import { applyMove, canDrop, canPick, cloneBoard, firstEmptySlot, front, isFrozen, isOpen, isStuck, isWon, rotateConveyors, settle } from "../core/board";
import { magnet, shuffleFronts } from "../core/boosters";
import { buildLevel, type Level } from "../core/levels";
import { bestMove } from "../core/solver";
import type { Board, Move, MoveResult, SlotRef } from "../core/types";
import { BOOSTERS, CONFIG, type BoosterId } from "../meta/config";
import { CARD_RULES } from "../meta/cards";
import { completeLevel, continueCost, loseLife, spendCoins, starsFor, useBooster } from "../meta/economy";
import { ticketsForWin } from "../meta/pass";
import { RACE, weekId } from "../meta/race";
import { revealPack } from "./cards";
import type { App } from "./app";
import { el, fmtClock, fmtNum, icon, wait } from "./dom";

/** How often conveyor shelves shift their front row. */
const BELT_MS = 6000;

const BOOSTER_ICON: Record<BoosterId, string> = { hint: "bulb", shuffle: "shuffle", freeze: "freeze", magnet: "magnet" };

interface Drag {
  from: SlotRef;
  ghost: HTMLElement;
  startX: number;
  startY: number;
  moved: boolean;
  pointerId: number;
}

export class GameScreen {
  private level: Level;
  private board: Board;
  private secondsLeft: number;
  private freezeUntil = 0;
  private lastTick = 0;
  private raf = 0;
  private ended = false;
  private busy = false;
  private continues = 0;
  private nextBelt = 0;
  private selected: SlotRef | null = null;
  private drag: Drag | null = null;
  private cab!: HTMLElement;
  private timerEl!: HTMLElement;
  private boosterBar!: HTMLElement;

  constructor(
    private app: App,
    private root: HTMLElement,
    private levelNo: number,
  ) {
    this.level = buildLevel(levelNo);
    this.board = cloneBoard(this.level.board);
    this.secondsLeft = this.level.spec.seconds;
    this.render();
    this.lastTick = performance.now();
    this.nextBelt = this.lastTick + BELT_MS;
    this.raf = requestAnimationFrame(this.tick);
    this.app.analytics.log("level_start", { level: levelNo });
    if (levelNo === 1) window.setTimeout(() => this.app.toast("Drag goods to match 3 of a kind!"), 300);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ended = true;
    this.endDrag();
  }

  onModalClosed(): void {
    this.lastTick = performance.now();
  }

  // ---------- render ----------
  private render(): void {
    const spec = this.level.spec;
    this.root.innerHTML = `
      <div class="tophud"><button class="rbtn orange" data-act="pause" aria-label="Pause">${icon("pause")}</button>
        <div class="timerbox">${icon("clock", "ti")}<b>${fmtClock(this.secondsLeft)}</b></div>
        <div class="lvtag">Level ${this.levelNo}${spec.hard ? ' <span class="hardtag">HARD</span>' : ""}</div></div>
      <div class="cabwrap"><div class="cab" style="grid-template-columns: repeat(${this.cols()}, minmax(0, 1fr))"></div></div>
      <div class="bbar">${BOOSTERS.map((b) => `<button class="bst" data-booster="${b}" aria-label="${b}">${icon(BOOSTER_ICON[b], "bi")}<span class="cnt"></span></button>`).join("")}</div>`;
    this.cab = this.root.querySelector(".cab")!;
    this.timerEl = this.root.querySelector(".timerbox")!;
    this.boosterBar = this.root.querySelector(".bbar")!;
    const rows = Math.ceil(spec.shelves / this.cols());
    this.cab.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
    this.cab.style.setProperty("--rows", String(rows));
    this.renderBoard();
    this.refreshBoosters();

    this.root.querySelector('[data-act="pause"]')!.addEventListener("click", () => this.pause());
    this.boosterBar.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-booster]")?.dataset.booster as BoosterId | undefined;
      if (b) this.useBooster(b);
    });
    this.cab.addEventListener("pointerdown", this.onDown);
    this.cab.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest(".adpill")) {
        const shelf = Number((e.target as HTMLElement).closest<HTMLElement>(".comp")!.dataset.shelf);
        this.unlockWithAd(shelf);
      }
    });
  }

  private renderBoard(board: Board = this.board, matching: number[] = []): void {
    this.cab.innerHTML = board.shelves
      .map((shelf, i) => {
        const fr = front(shelf);
        const back = shelf.rows[1];
        const waiting = shelf.rows.length - 1;
        const locked = !isOpen(shelf);
        const sel = (slot: number) => (this.selected && this.selected.shelf === i && this.selected.slot === slot ? " selected" : "");
        const ice = (slot: number) => (isFrozen(shelf, slot) && fr[slot] ? `<i class="ice"><b>${shelf.ice![slot]}</b></i>` : "");
        // Mystery shelves hide what waits behind the front row.
        const backItem = (x: string | null) => (x ? icon(shelf.mystery ? "box" : x) : "");
        return `<div class="comp${locked ? " lk" : ""}${shelf.conveyor ? " belt" : ""}${shelf.mystery ? " mystery" : ""}${matching.includes(i) ? " matching" : ""}" data-shelf="${i}">
          <div class="bk">${(back ?? [null, null, null]).map((x) => `<span>${backItem(x)}</span>`).join("")}</div>
          <div class="fr">${fr.map((x, slot) => `<span class="slot${sel(slot)}${isFrozen(shelf, slot) ? " frozen" : ""}" data-slot="${slot}">${x ? icon(x) : ""}${ice(slot)}</span>`).join("")}</div>
          ${shelf.conveyor && !locked ? `<span class="beltmark">${icon("play", "tiny")}${icon("play", "tiny")}</span>` : ""}
          ${waiting > 1 ? `<span class="rowsleft">+${waiting}</span>` : ""}
          ${locked ? `<div class="locked">${chains()}<div class="padl">${icon("lock", "pli")}<b>${shelf.lock}</b></div><button class="adpill"><span>AD</span>${icon("play", "tiny")} Unlock</button></div>` : ""}
        </div>`;
      })
      .join("");
  }

  /** Up to three shelves stack in one column; boards of 9+ that divide by three use three columns; the rest use two. */
  private cols(): number {
    const n = this.level.spec.shelves;
    if (n <= 3) return 1;
    return n > 8 && n % 3 === 0 ? 3 : 2;
  }

  refreshBoosters(): void {
    if (!this.boosterBar) return;
    for (const b of BOOSTERS) {
      const cnt = this.boosterBar.querySelector<HTMLElement>(`[data-booster="${b}"] .cnt`)!;
      const n = this.app.data.boosters[b];
      cnt.textContent = n > 0 ? String(n) : "+";
      cnt.classList.toggle("plus", n === 0);
    }
  }

  // ---------- timer ----------
  private tick = (t: number) => {
    if (this.ended) return;
    const dt = (t - this.lastTick) / 1000;
    this.lastTick = t;
    const frozen = Date.now() < this.freezeUntil;
    this.timerEl.classList.toggle("frozen", frozen);
    if (!this.app.modalOpen && !document.hidden && !frozen && !this.busy) {
      this.secondsLeft -= Math.min(dt, 0.25);
      if (this.secondsLeft <= 0) {
        this.secondsLeft = 0;
        this.outOfTime();
      }
    }
    if (t >= this.nextBelt) {
      this.nextBelt = t + BELT_MS;
      if (!this.app.modalOpen && !this.busy && !this.drag && !frozen) {
        const moved = rotateConveyors(this.board);
        if (moved) {
          this.board = moved;
          this.selected = null;
          this.renderBoard();
          this.cab.querySelectorAll(".comp.belt .fr").forEach((f) => f.classList.add("slide"));
        }
      }
    }
    const b = this.timerEl.querySelector("b")!;
    b.textContent = fmtClock(this.secondsLeft);
    this.timerEl.classList.toggle("low", this.secondsLeft <= 10);
    this.raf = requestAnimationFrame(this.tick);
  };

  // ---------- input ----------
  private refAt(x: number, y: number): { slot: SlotRef | null; shelf: number | null } {
    const hit = document.elementFromPoint(x, y) as HTMLElement | null;
    const comp = hit?.closest<HTMLElement>(".comp");
    if (!comp) return { slot: null, shelf: null };
    const shelf = Number(comp.dataset.shelf);
    const slotEl = hit?.closest<HTMLElement>(".slot");
    return { slot: slotEl ? { shelf, slot: Number(slotEl.dataset.slot) } : null, shelf };
  }

  private onDown = (e: PointerEvent) => {
    if (this.busy || this.ended || this.app.modalOpen || e.button > 0) return;
    if ((e.target as HTMLElement).closest(".adpill")) return;
    const { slot, shelf } = this.refAt(e.clientX, e.clientY);
    // Tap-to-move: a selected item goes to the tapped slot or shelf.
    if (this.selected && (slot || shelf !== null)) {
      const target = this.dropTarget(slot, shelf);
      if (target && !(slot && canPick(this.board, slot))) {
        const from = this.selected;
        this.selected = null;
        this.tryMove({ from, to: target });
        return;
      }
    }
    if (slot && isFrozen(this.board.shelves[slot.shelf], slot.slot)) {
      this.app.fx("nope", "warning");
      this.app.toast("Frozen! Make 2 matches to thaw it");
      return;
    }
    if (!slot || !canPick(this.board, slot)) {
      if (this.selected) {
        this.selected = null;
        this.renderBoard();
      }
      return;
    }
    const slotEl = this.slotEl(slot);
    const svg = slotEl.querySelector("svg")!;
    const r = svg.getBoundingClientRect();
    const ghost = el("div", "ghost", svg.outerHTML);
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    this.drag = { from: slot, ghost, startX: e.clientX, startY: e.clientY, moved: false, pointerId: e.pointerId };
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    window.addEventListener("pointercancel", this.onCancel);
    e.preventDefault();
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
      this.root.appendChild(d.ghost);
      this.slotEl(d.from).classList.add("lifted");
      this.selected = null;
      this.app.fx("pick", "light");
    }
    if (d.moved) d.ghost.style.transform = `translate(${dx}px, ${dy - 14}px) scale(1.15)`;
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    this.endDrag();
    if (!d.moved) {
      this.selected = d.from;
      this.app.fx("pick", "light");
      this.renderBoard();
      return;
    }
    const { slot, shelf } = this.refAt(e.clientX, e.clientY);
    const target = this.dropTarget(slot, shelf);
    if (target) this.tryMove({ from: d.from, to: target });
    else {
      this.app.fx("nope");
      this.renderBoard();
    }
  };

  private onCancel = () => {
    this.endDrag();
    this.renderBoard();
  };

  private endDrag(): void {
    if (!this.drag) return;
    this.drag.ghost.remove();
    this.drag = null;
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    window.removeEventListener("pointercancel", this.onCancel);
  }

  /** Dropping on an empty slot uses that slot; anywhere else on a shelf uses its first empty slot. */
  private dropTarget(slot: SlotRef | null, shelf: number | null): SlotRef | null {
    if (slot && canDrop(this.board, slot)) return slot;
    if (shelf === null) return null;
    const free = firstEmptySlot(this.board, shelf);
    return free >= 0 ? { shelf, slot: free } : null;
  }

  private slotEl(ref: SlotRef): HTMLElement {
    return this.cab.querySelector<HTMLElement>(`.comp[data-shelf="${ref.shelf}"] .slot[data-slot="${ref.slot}"]`)!;
  }

  // ---------- moves ----------
  private async tryMove(move: Move): Promise<void> {
    if (move.from.shelf === move.to.shelf && move.from.slot === move.to.slot) {
      this.renderBoard();
      return;
    }
    let res: MoveResult;
    try {
      res = applyMove(this.board, move);
    } catch {
      this.renderBoard();
      return;
    }
    // Show the item landing (and the triple popping) before the shelf settles.
    const landed = cloneBoard(this.board);
    landed.shelves[move.to.shelf].rows[0][move.to.slot] = landed.shelves[move.from.shelf].rows[0][move.from.slot];
    landed.shelves[move.from.shelf].rows[0][move.from.slot] = null;
    await this.commit(res, landed);
  }

  private async commit(res: MoveResult, preview?: Board): Promise<void> {
    if (res.matched.length) this.app.fx("match", "medium");
    else if (preview) this.app.fx("drop");
    if (res.matched.length && preview) {
      this.busy = true;
      this.renderBoard(preview, res.matched);
      await wait(320);
      this.busy = false;
    }
    this.board = res.board;
    this.renderBoard();
    if (res.unlocked.length) {
      this.app.fx("unlock", "success");
      this.app.toast("Shelf unlocked!");
    }
    if (isWon(this.board)) this.win();
    else if (isStuck(this.board)) this.stuck();
  }

  // ---------- boosters ----------
  private useBooster(id: BoosterId): void {
    if (this.busy || this.ended) return;
    if (this.app.data.boosters[id] <= 0) {
      this.app.openBoosterBuy(id, () => this.refreshBoosters());
      return;
    }
    let applied = false;
    if (id === "hint") {
      const m = bestMove(this.board);
      if (m) {
        applied = true;
        this.selected = null;
        this.renderBoard();
        this.slotEl(m.from).classList.add("hint");
        this.slotEl(m.to).classList.add("hint");
      }
    } else if (id === "shuffle") {
      applied = true;
      void this.commit(shuffleFronts(this.board, Math.random));
    } else if (id === "freeze") {
      applied = true;
      this.freezeUntil = Date.now() + CONFIG.boosters.freezeSeconds * 1000;
    } else if (id === "magnet") {
      const res = magnet(this.board);
      if (res) {
        applied = true;
        void this.commit(res);
      }
    }
    if (applied) {
      this.app.update((s) => useBooster(s, id));
      this.app.analytics.log("booster_use", { booster: id, level: this.levelNo });
    }
    else this.app.toast("Nothing to do right now");
  }

  private async unlockWithAd(shelf: number): Promise<void> {
    if (await this.app.rewarded("unlock_chain")) {
      const next = cloneBoard(this.board);
      next.shelves[shelf].lock = 0;
      const res = settle(next);
      await this.commit({ board: next, ...res, unlocked: [shelf, ...res.unlocked] });
    }
  }

  // ---------- end states ----------
  private pause(): void {
    this.app.modal({
      title: "Paused",
      body: `<p class="ptxt">Level ${this.levelNo}</p>`,
      buttons: [
        { label: "Resume", onClick: () => this.app.closeModal() },
        {
          label: "Quit level · lose 1 life",
          cls: "linkbtn",
          onClick: () => {
            this.app.update((s) => loseLife(s, Date.now()));
            this.app.showHome();
          },
        },
      ],
    });
  }

  private win(): void {
    this.ended = true;
    const stars = starsFor(this.secondsLeft, this.level.spec.seconds);
    const packsBefore = this.app.data.cards.packs;
    this.app.update((s) => completeLevel(s, this.levelNo, stars, Date.now()));
    const newPack = this.app.data.cards.packs > packsBefore;
    const race = this.app.data.race;
    const inRace = !!race && !race.claimed && race.week === weekId(Date.now());
    this.app.analytics.log("level_complete", { level: this.levelNo, stars, seconds_left: Math.round(this.secondsLeft) });
    const meter = newPack ? CARD_RULES.winsPerPack : this.app.data.cards.winsTowardPack;
    this.app.fx("win", "success");
    let watched = false;
    const starIcons = [1, 2, 3].map((n) => icon(n <= stars ? "star" : "star0", `st s${n}`)).join("");
    const panel = this.app.modal({
      title: `Level ${this.levelNo} complete!`,
      cls: "wp",
      body: `<div class="starsrow">${starIcons}</div><div class="reward">${icon("coin", "rc")}<b>+${CONFIG.rewards.winCoins}</b></div>
        <div class="prog"><span>${icon("ticket", "pi")}Pass</span><div class="bar"><i style="width:100%"></i></div><b>+${ticketsForWin(stars)}</b></div>
        <div class="prog"><span>${icon("cards", "pi")}Cards</span><div class="bar"><i class="pink" style="width:${(meter / CARD_RULES.winsPerPack) * 100}%"></i></div><b>${meter}/${CARD_RULES.winsPerPack}</b></div>
        ${inRace ? `<div class="prog"><span>${icon("trophy", "pi")}Race</span><div class="bar"><i style="width:${(race!.wins / RACE.target) * 100}%"></i></div><b>${race!.wins}/${RACE.target}</b></div>` : ""}
        ${newPack ? `<p class="ptxt packearned">${icon("cards", "tiny")} You earned a card pack!</p>` : ""}`,
      buttons: [
        ...(newPack ? [{ label: `${icon("cards", "bti")} Open card pack`, cls: "btn gold", onClick: () => revealPack(this.app, () => this.app.showHome()) }] : []),
        {
          label: `${icon("play", "bti")} Triple it · ${icon("coin", "bti")} ${CONFIG.rewards.winCoins * CONFIG.rewards.tripleMultiplier}`,
          cls: "btn purple",
          ad: true,
          onClick: async () => {
            if (await this.app.rewarded("triple_coins")) {
              watched = true;
              const extra = CONFIG.rewards.winCoins * (CONFIG.rewards.tripleMultiplier - 1);
              this.app.update((s) => ({ ...s, coins: s.coins + extra }));
              panel.querySelector(".reward b")!.textContent = `+${CONFIG.rewards.winCoins * CONFIG.rewards.tripleMultiplier}`;
              panel.querySelector<HTMLButtonElement>(".btn.purple")!.remove();
            }
          },
        },
        {
          label: "Continue",
          onClick: async () => {
            await this.app.maybeInterstitial(this.levelNo, watched);
            this.app.showHome();
          },
        },
      ],
    });
  }

  private giveUp = async () => {
    this.ended = true;
    this.app.analytics.log("level_fail", { level: this.levelNo, continues: this.continues });
    this.app.update((s) => loseLife(s, Date.now()));
    await this.app.maybeInterstitial(this.levelNo, false);
    this.app.showHome();
  };

  private outOfTime(): void {
    this.app.fx("lose", "warning");
    const cost = continueCost(this.continues);
    const left = this.board.shelves.reduce((n, s) => n + s.rows.flat().filter(Boolean).length, 0);
    this.app.modal({
      title: "Out of time!",
      tone: "red",
      body: `${icon("clock", "bigicon wob")}<p class="ptxt">Only <b>${left} goods</b> left.<br>So close!</p>`,
      buttons: [
        {
          label: `${icon("play", "bti")} +${CONFIG.continues.adSeconds} seconds`,
          cls: "btn purple",
          ad: true,
          onClick: async () => {
            if (await this.app.rewarded("continue")) this.addTime(CONFIG.continues.adSeconds);
          },
        },
        {
          label: `+${CONFIG.continues.seconds} sec · ${icon("coin", "bti")} ${fmtNum(cost)}`,
          onClick: () => {
            if (this.app.update((s) => spendCoins(s, cost))) {
              this.continues++;
              this.addTime(CONFIG.continues.seconds);
            } else this.app.notEnoughCoins();
          },
        },
        { label: `Give up · lose 1 ${icon("heart", "tiny")}`, cls: "linkbtn", onClick: this.giveUp },
      ],
    });
  }

  private addTime(seconds: number): void {
    this.secondsLeft += seconds;
    this.app.closeModal();
  }

  private stuck(): void {
    this.app.fx("lose", "warning");
    this.app.modal({
      title: "No space left!",
      tone: "red",
      body: `${icon("magnet", "bigicon")}<p class="ptxt">Every shelf is full.<br>A magnet clears a set and makes room.</p>`,
      buttons: [
        {
          label: `${icon("play", "bti")} Free magnet`,
          cls: "btn purple",
          ad: true,
          onClick: async () => {
            if (await this.app.rewarded("free_booster")) {
              const res = magnet(this.board);
              this.app.closeModal();
              if (res) await this.commit(res);
            }
          },
        },
        ...(this.app.data.boosters.magnet > 0
          ? [
              {
                label: `Use magnet (${this.app.data.boosters.magnet} left)`,
                onClick: () => {
                  this.app.closeModal();
                  this.useBooster("magnet");
                },
              },
            ]
          : []),
        { label: `Give up · lose 1 ${icon("heart", "tiny")}`, cls: "linkbtn", onClick: this.giveUp },
      ],
    });
  }
}

/** Two crossing chains drawn as SVG links, laid over a locked shelf. */
function chains(): string {
  const links: string[] = [];
  for (const [x0, y0, x1, y1] of [
    [-5, 5, 125, 105],
    [-5, 105, 125, 5],
  ]) {
    const ang = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    for (let k = 0; k < 11; k++) {
      const t = k / 10;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      links.push(
        k % 2 === 0
          ? `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="8" ry="4.6" transform="rotate(${ang.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="none" stroke="url(#cSilver)" stroke-width="3.2"/>`
          : `<rect x="${(x - 7).toFixed(1)}" y="${(y - 1.6).toFixed(1)}" width="14" height="3.2" rx="1.6" transform="rotate(${ang.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#9aa6b8"/>`,
      );
    }
  }
  return `<svg class="chains" viewBox="0 0 120 110" preserveAspectRatio="xMidYMid slice">${links.join("")}</svg>`;
}
