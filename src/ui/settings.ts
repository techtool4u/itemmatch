import { PRODUCTS } from "../meta/config";
import { grant, type Settings } from "../meta/economy";
import type { App } from "./app";
import { icon } from "./dom";

/** Re-grant non-consumables the store says the player owns (new phone, reinstall). */
export async function restorePurchases(app: App): Promise<void> {
  const ids = await app.iap.restore();
  const fresh = ids.filter((id) => !app.data.ownedProducts.includes(id));
  for (const id of fresh) {
    const p = PRODUCTS.find((x) => x.id === id);
    if (p) app.update((s) => ({ ...grant(s, p.contents, app.now()), ownedProducts: [...s.ownedProducts, id] }));
  }
  app.toast(fresh.length ? "Purchases restored" : ids.length ? "Everything is already restored" : "Nothing to restore");
}

export function openSettings(app: App): void {
  const row = (key: keyof Settings, art: string, label: string) =>
    `<label class="setrow">${icon(art, "rci")}<span>${label}</span><input type="checkbox" id="set-${key}" data-set="${key}" ${app.data.settings[key] ? "checked" : ""}><i class="switch"></i></label>`;
  const panel = app.modal({
    title: "Settings",
    dismissible: true,
    body: `<div class="setlist">${row("sound", "speaker", "Sound effects")}${row("music", "note", "Music")}${row("haptics", "vibrate", "Vibration")}</div>`,
    buttons: [
      { label: `${icon("restore", "bti")} Restore purchases`, cls: "btn plainbtn", onClick: () => restorePurchases(app) },
      ...(app.ads.showPrivacyOptions
        ? [{ label: `${icon("shield", "bti")} Privacy & ad choices`, cls: "btn plainbtn", onClick: () => app.ads.showPrivacyOptions!() }]
        : []),
    ],
  });
  panel.insertAdjacentHTML("beforeend", `<p class="version">Pantry Pop v${__APP_VERSION__}</p>`);
  panel.addEventListener("change", (e) => {
    const input = e.target as HTMLInputElement;
    const key = input.dataset.set as keyof Settings | undefined;
    if (!key) return;
    app.update((s) => ({ ...s, settings: { ...s.settings, [key]: input.checked } }));
    app.applySettings();
    if (key === "haptics" && input.checked) app.haptic.buzz("medium");
  });
}
