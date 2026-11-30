import { newSave, type SaveData } from "./economy";

const KEY = "pantrypop.save.v1";

/** Local save. Production adds cloud save (Firebase) on top so progress follows the player. */
export function load(now: number): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw) as SaveData;
      if (data.version === 1) {
        const fresh = newSave(now);
        // Older saves lack newer fields; fill them in so updates never lose progress.
        return {
          ...fresh,
          ...data,
          pass: { ...fresh.pass, ...data.pass },
          cards: { ...fresh.cards, ...data.cards },
          settings: { ...fresh.settings, ...data.settings },
        };
      }
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return newSave(now);
}

export function save(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage blocked: progress lives for this session only */
  }
}
