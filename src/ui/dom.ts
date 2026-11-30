export function icon(name: string, cls = "i"): string {
  return `<svg class="${cls}" aria-hidden="true"><use href="#g-${name}"/></svg>`;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", html = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function fmtNum(n: number): string {
  return n.toLocaleString("en-US");
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function fmtWait(ms: number): string {
  const m = Math.ceil(ms / 60000);
  if (m >= 24 * 60) return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

export const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
