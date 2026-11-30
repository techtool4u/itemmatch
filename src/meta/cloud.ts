import type { SaveData } from "./economy";

/**
 * Pick between the save on this phone and the one in the cloud.
 * The newer one wins; a brand-new install (never saved) always takes the cloud copy.
 */
export function pickSave(local: SaveData, cloud: SaveData | null): "local" | "cloud" {
  if (!cloud) return "local";
  if (!local.savedAt) return "cloud";
  return (cloud.savedAt ?? 0) > local.savedAt ? "cloud" : "local";
}
