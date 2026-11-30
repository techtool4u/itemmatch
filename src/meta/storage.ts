import { newSave, type SaveData } from "./economy";

const KEY = "pantrypop.save.v1";

/** Local save. Production adds cloud save (Firebase) on top so progress follows the player. */
export function load(now: number): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw) as SaveData;
      if (data.version === 1) return { ...newSave(now), ...data };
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
