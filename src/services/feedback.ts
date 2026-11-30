import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export type Sfx = "pick" | "drop" | "match" | "unlock" | "win" | "lose" | "tap" | "coin" | "card" | "nope";
export type Buzz = "light" | "medium" | "success" | "warning";

/**
 * Sound effects and music, synthesized with Web Audio, so there are no audio
 * files to license or download. Browsers only allow audio after the first
 * tap, so the context starts on the first pointer press.
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer = 0;
  private nextNote = 0;
  private step = 0;
  sfxOn = true;
  musicOn = true;

  constructor() {
    const start = () => {
      this.ensure();
      if (this.musicOn) this.startMusic();
    };
    window.addEventListener("pointerdown", start, { once: true });
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.12;
    this.musicGain.connect(this.master);
    return this.ctx;
  }

  private tone(freq: number, at: number, dur: number, type: OscillatorType = "sine", vol = 0.5, out?: AudioNode, slideTo?: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out ?? this.master!);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  play(name: Sfx): void {
    if (!this.sfxOn) return;
    const ctx = this.ensure();
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime;
    switch (name) {
      case "tap":
        this.tone(880, t, 0.05, "triangle", 0.25);
        break;
      case "pick":
        this.tone(520, t, 0.08, "triangle", 0.35, undefined, 780);
        break;
      case "drop":
        this.tone(330, t, 0.1, "sine", 0.5, undefined, 220);
        break;
      case "nope":
        this.tone(200, t, 0.12, "square", 0.15, undefined, 150);
        break;
      case "match":
        [660, 830, 990].forEach((f, i) => this.tone(f, t + i * 0.06, 0.18, "triangle", 0.4));
        this.tone(1320, t + 0.18, 0.25, "sine", 0.25);
        break;
      case "coin":
        this.tone(1250, t, 0.08, "square", 0.15);
        this.tone(1880, t + 0.07, 0.18, "square", 0.15);
        break;
      case "unlock":
      case "card":
        [880, 1100, 1320, 1760].forEach((f, i) => this.tone(f, t + i * 0.05, 0.2, "sine", 0.3));
        break;
      case "win":
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.1, i === 5 ? 0.5 : 0.16, "triangle", 0.4));
        break;
      case "lose":
        [494, 440, 392, 330].forEach((f, i) => this.tone(f, t + i * 0.14, 0.22, "triangle", 0.35));
        break;
    }
  }

  // A soft, looping pentatonic tune. Scheduled a little ahead so it stays smooth.
  private static TUNE = [0, 4, 7, 9, 7, 4, 2, 4, 0, 2, 4, 7, 9, 12, 9, 7];
  private static BASS = [0, 0, -5, -5, -3, -3, -5, -5];

  startMusic(): void {
    const ctx = this.ensure();
    if (!ctx || this.musicTimer) return;
    this.nextNote = ctx.currentTime + 0.1;
    const beat = 0.32;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running") return;
      while (this.nextNote < this.ctx.currentTime + 0.4) {
        const n = Sound.TUNE[this.step % Sound.TUNE.length];
        const freq = 392 * Math.pow(2, n / 12);
        if (this.step % 4 !== 3) this.tone(freq, this.nextNote, beat * 0.9, "triangle", 0.5, this.musicGain!);
        if (this.step % 2 === 0) {
          const b = Sound.BASS[(this.step / 2) % Sound.BASS.length];
          this.tone(131 * Math.pow(2, b / 12), this.nextNote, beat * 1.8, "sine", 0.6, this.musicGain!);
        }
        this.nextNote += beat;
        this.step++;
      }
    }, 100);
  }

  stopMusic(): void {
    window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    if (on && this.ctx) this.startMusic();
    else this.stopMusic();
  }
}

/** Vibration: the native Haptics plugin on phones, the Vibration API in browsers that have it. */
export class Haptic {
  on = true;
  private native = Capacitor.isNativePlatform();

  buzz(kind: Buzz): void {
    if (!this.on) return;
    if (this.native) {
      if (kind === "success") void Haptics.notification({ type: NotificationType.Success });
      else if (kind === "warning") void Haptics.notification({ type: NotificationType.Warning });
      else void Haptics.impact({ style: kind === "light" ? ImpactStyle.Light : ImpactStyle.Medium });
      return;
    }
    const ms = { light: 8, medium: 18, success: [12, 40, 24], warning: [30, 50, 30] }[kind];
    navigator.vibrate?.(ms);
  }
}
