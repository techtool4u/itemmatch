import { PRODUCTS } from "../meta/config";
import { grant, type Settings } from "../meta/economy";
import type { SignInProvider } from "../services/firebase";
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
  await app.syncClub();
  app.toast(fresh.length ? "Purchases restored" : ids.length ? "Everything is already restored" : "Nothing to restore");
}

async function linkAccount(app: App, provider: SignInProvider): Promise<void> {
  const r = await app.analytics.link(provider);
  if (r === "failed") {
    app.toast("Couldn't sign in. Please try again.");
    return;
  }
  if (r === "switched") {
    const cloud = await app.analytics.loadCloud();
    if (cloud) {
      app.adoptSave(cloud);
      app.toast("Progress loaded from your account");
      app.showHome();
      return;
    }
  }
  app.toast("Progress is now saved to your account");
  app.closeModal();
}

/** Two-step email flow: enter email, get a 6-digit code, enter it. */
function emailFlow(app: App, mode: "link" | "restore"): void {
  const acct = app.analytics.email!;
  const askEmail = () => {
    const panel = app.modal({
      title: mode === "link" ? "Save progress" : "Load progress",
      dismissible: true,
      body: `<p class="ptxt">${mode === "link" ? "Add your email to keep your progress if you change phones." : "Enter the email you saved your progress with."}</p>
        <input class="field" id="acct-email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com">`,
      buttons: [
        {
          label: "Send code",
          onClick: async () => {
            const email = panel.querySelector<HTMLInputElement>("#acct-email")!.value.trim();
            if (!/^\S+@\S+\.\S+$/.test(email)) return app.toast("Please enter a valid email");
            const err = mode === "link" ? await acct.startLink(email) : await acct.startRestore(email);
            if (err) app.toast(err);
            else askCode(email);
          },
        },
      ],
    });
  };
  const askCode = (email: string) => {
    const panel = app.modal({
      title: "Enter the code",
      dismissible: true,
      body: `<p class="ptxt">We sent a 6-digit code to <b>${email.replace(/</g, "&lt;")}</b>.</p>
        <input class="field code" id="acct-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456">`,
      buttons: [
        {
          label: "Confirm",
          onClick: async () => {
            const code = panel.querySelector<HTMLInputElement>("#acct-code")!.value.replace(/\D/g, "");
            const err = mode === "link" ? await acct.confirmLink(email, code) : await acct.confirmRestore(email, code);
            if (err) return app.toast(err);
            if (mode === "restore") {
              const cloud = await app.analytics.loadCloud();
              if (cloud) app.adoptSave(cloud);
              app.toast(cloud ? "Progress loaded" : "Signed in. No saved progress found yet");
              app.showHome();
            } else {
              app.toast("Progress saved to your email");
              app.closeModal();
            }
          },
        },
      ],
    });
  };
  askEmail();
}

export async function openSettings(app: App): Promise<void> {
  const emailLinked = app.analytics.email ? await app.analytics.email.linked().catch(() => null) : null;
  const providers = app.analytics.signInProviders();
  const linked = providers.length ? await app.analytics.linkedProvider() : null;
  const label: Record<SignInProvider, string> = { google: "Google", apple: "Apple" };
  const row = (key: keyof Settings, art: string, label: string) =>
    `<label class="setrow">${icon(art, "rci")}<span>${label}</span><input type="checkbox" id="set-${key}" data-set="${key}" ${app.data.settings[key] ? "checked" : ""}><i class="switch"></i></label>`;
  const panel = app.modal({
    title: "Settings",
    dismissible: true,
    body: `<div class="setlist">${row("sound", "speaker", "Sound effects")}${row("music", "note", "Music")}${row("haptics", "vibrate", "Vibration")}</div>`,
    buttons: [
      { label: `${icon("restore", "bti")} Restore purchases`, cls: "btn plainbtn", onClick: () => restorePurchases(app) },
      ...(app.analytics.email && !emailLinked
        ? [
            { label: "Save progress with email", cls: "btn plainbtn", onClick: () => emailFlow(app, "link") },
            { label: "Load saved progress", cls: "btn plainbtn", onClick: () => emailFlow(app, "restore") },
          ]
        : []),
      ...(linked
        ? []
        : providers.map((p) => ({ label: `Save progress with ${label[p]}`, cls: "btn plainbtn", onClick: () => linkAccount(app, p) }))),
      ...(app.ads.showPrivacyOptions
        ? [{ label: `${icon("shield", "bti")} Privacy & ad choices`, cls: "btn plainbtn", onClick: () => app.ads.showPrivacyOptions!() }]
        : []),
    ],
  });
  panel.insertAdjacentHTML(
    "beforeend",
    `<p class="version">${emailLinked ? `Progress saved to ${emailLinked.replace(/</g, "&lt;")} · ` : linked ? `Progress saved with ${label[linked]} · ` : app.analytics.enabled ? "Progress backed up on this phone's account · " : ""}Pantry Pop v${__APP_VERSION__}</p>`,
  );
  panel.addEventListener("change", (e) => {
    const input = e.target as HTMLInputElement;
    const key = input.dataset.set as keyof Settings | undefined;
    if (!key) return;
    app.update((s) => ({ ...s, settings: { ...s.settings, [key]: input.checked } }));
    app.applySettings();
    if (key === "haptics" && input.checked) app.haptic.buzz("medium");
  });
}
