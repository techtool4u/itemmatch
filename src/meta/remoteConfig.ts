import { CONFIG } from "./config";

type Json = Record<string, unknown>;

/**
 * Merge a Remote Config override (the "game_config" JSON value) into CONFIG.
 * Only keys that already exist, with the same type, are taken, so a typo or a
 * bad value in the Firebase console can't break the game. Returns the keys changed.
 */
export function applyOverrides(raw: string, target: Json = CONFIG as unknown as Json): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  const changed: string[] = [];
  const walk = (src: unknown, dst: Json, path: string) => {
    if (!src || typeof src !== "object" || Array.isArray(src)) return;
    for (const [k, v] of Object.entries(src as Json)) {
      if (!(k in dst)) continue;
      const cur = dst[k];
      const here = path ? `${path}.${k}` : k;
      if (Array.isArray(cur)) {
        if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === typeof cur[0])) {
          dst[k] = v;
          changed.push(here);
        }
      } else if (cur && typeof cur === "object") {
        walk(v, cur as Json, here);
      } else if (typeof v === typeof cur && (typeof v !== "number" || Number.isFinite(v))) {
        dst[k] = v;
        changed.push(here);
      }
    }
  };
  walk(parsed, target, "");
  return changed;
}
