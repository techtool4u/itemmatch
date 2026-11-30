import { newSave, type SaveData } from "./economy";

const KEY = "pantrypop.save.v1";

/** Called after every local save; cloud save hooks in here. */
let onSaved: ((data: SaveData) => void) | null = null;
export function setSaveListener(fn: (data: SaveData) => void): void {
  onSaved = fn;
}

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
          club: { ...fresh.club, ...data.club },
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
    onSaved?.(data);
  } catch {
    /* storage blocked: progress lives for this session only */
  }
}
