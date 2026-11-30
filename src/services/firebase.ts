import { Capacitor } from "@capacitor/core";
import { FirebaseAnalytics } from "@capacitor-firebase/analytics";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
import { FirebaseCrashlytics } from "@capacitor-firebase/crashlytics";
import { FirebaseFirestore } from "@capacitor-firebase/firestore";
import { FirebaseRemoteConfig } from "@capacitor-firebase/remote-config";
import type { SaveData } from "../meta/economy";

export type EventParams = Record<string, string | number | boolean>;
export type SignInProvider = "google" | "apple";

/** Email-code account, so progress can move to another phone. Each call returns an error message or null. */
export interface EmailAccount {
  linked(): Promise<string | null>;
  startLink(email: string): Promise<string | null>;
  confirmLink(email: string, code: string): Promise<string | null>;
  startRestore(email: string): Promise<string | null>;
  confirmRestore(email: string, code: string): Promise<string | null>;
}

/**
 * Firebase boundary: analytics events, crash reports, remote config and cloud
 * save. The game calls this whether or not Firebase is set up; without it,
 * every call quietly does nothing.
 */
export interface Backend {
  readonly enabled: boolean;
  log(name: string, params?: EventParams): void;
  reportError(message: string, stack?: string): void;
  /** The "game_config" Remote Config value, or null. */
  fetchConfig(): Promise<string | null>;
  /** The cloud copy of the save for the signed-in player, or null. */
  loadCloud(): Promise<SaveData | null>;
  saveCloud(data: SaveData): Promise<void>;
  /** Providers the player can link to keep progress across phones. Empty when not set up. */
  signInProviders(): SignInProvider[];
  /** Which provider the account is linked to, or null if it's only anonymous. */
  linkedProvider(): Promise<SignInProvider | null>;
  link(provider: SignInProvider): Promise<"linked" | "switched" | "failed">;
  /** Present when the backend supports email-code accounts. */
  readonly email?: EmailAccount;
}

/**
 * Supabase for data (saves, config, events) plus native Firebase for analytics
 * and crash reports when its config files are in the app.
 */
export class CombinedBackend implements Backend {
  readonly enabled = true;
  constructor(
    private data: Backend,
    private telemetry: Backend,
  ) {}
  get email() {
    return this.data.email;
  }
  log(name: string, params?: EventParams) {
    this.data.log(name, params);
    this.telemetry.log(name, params);
  }
  reportError(message: string, stack?: string) {
    this.data.reportError(message, stack);
    this.telemetry.reportError(message, stack);
  }
  fetchConfig() {
    return this.data.fetchConfig();
  }
  loadCloud() {
    return this.data.loadCloud();
  }
  saveCloud(d: SaveData) {
    return this.data.saveCloud(d);
  }
  signInProviders(): SignInProvider[] {
    return [];
  }
  async linkedProvider() {
    return null;
  }
  async link() {
    return "failed" as const;
  }
}

export class NoBackend implements Backend {
  readonly enabled = false;
  log(name: string, params?: EventParams): void {
    if (import.meta.env.DEV) console.debug("[analytics]", name, params ?? {});
  }
  reportError(): void {}
  async fetchConfig() {
    return null;
  }
  async loadCloud() {
    return null;
  }
  async saveCloud() {}
  signInProviders(): SignInProvider[] {
    return [];
  }
  async linkedProvider() {
    return null;
  }
  async link() {
    return "failed" as const;
  }
}

/**
 * Native Firebase through the Capacitor Firebase plugins. The plugins are only
 * built into the app when google-services.json / GoogleService-Info.plist are
 * present (see capacitor.config.ts), so this is only used when they are.
 */
export class FirebaseBackend implements Backend {
  readonly enabled = true;
  private uid: Promise<string | null>;

  static available(): boolean {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("FirebaseAnalytics");
  }

  constructor() {
    this.uid = this.signIn();
    window.addEventListener("error", (e) => this.reportError(e.message, e.error?.stack));
    window.addEventListener("unhandledrejection", (e) => this.reportError(String(e.reason?.message ?? e.reason), e.reason?.stack));
  }

  private async signIn(): Promise<string | null> {
    if (!Capacitor.isPluginAvailable("FirebaseAuthentication")) return null;
    try {
      const { user } = await FirebaseAuthentication.getCurrentUser();
      const uid = user?.uid ?? (await FirebaseAuthentication.signInAnonymously()).user?.uid ?? null;
      if (uid) {
        void FirebaseCrashlytics.setUserId({ userId: uid }).catch(() => undefined);
        void FirebaseAnalytics.setUserId({ userId: uid }).catch(() => undefined);
      }
      return uid;
    } catch (e) {
      console.warn("Firebase sign-in failed", JSON.stringify(e));
      return null;
    }
  }

  log(name: string, params: EventParams = {}): void {
    void FirebaseAnalytics.logEvent({ name, params }).catch(() => undefined);
  }

  reportError(message: string, stack?: string): void {
    void FirebaseCrashlytics.recordException({ message: message || "Unknown error", ...(stack ? { stacktrace: parseStack(stack) } : {}) }).catch(() => undefined);
  }

  async fetchConfig(): Promise<string | null> {
    try {
      await FirebaseRemoteConfig.setMinimumFetchInterval({ minimumFetchIntervalInSeconds: 3600 });
      await FirebaseRemoteConfig.fetchAndActivate();
      const { value } = await FirebaseRemoteConfig.getString({ key: "game_config" });
      return value || null;
    } catch {
      return null;
    }
  }

  async loadCloud(): Promise<SaveData | null> {
    const uid = await this.uid;
    if (!uid) return null;
    try {
      const { snapshot } = await FirebaseFirestore.getDocument<{ data: string }>({ reference: `saves/${uid}` });
      return snapshot.data?.data ? (JSON.parse(snapshot.data.data) as SaveData) : null;
    } catch {
      return null;
    }
  }

  async saveCloud(data: SaveData): Promise<void> {
    const uid = await this.uid;
    if (!uid) return;
    try {
      await FirebaseFirestore.setDocument({
        reference: `saves/${uid}`,
        data: { data: JSON.stringify(data), savedAt: data.savedAt, level: data.level },
      });
    } catch (e) {
      console.warn("Cloud save failed", JSON.stringify(e));
    }
  }

  /** Set VITE_FIREBASE_SIGNIN=google,apple once those providers are configured in Firebase and the native projects. */
  signInProviders(): SignInProvider[] {
    const raw = (import.meta.env.VITE_FIREBASE_SIGNIN as string | undefined) ?? "";
    return raw
      .split(",")
      .map((x) => x.trim())
      .filter((x): x is SignInProvider => x === "google" || (x === "apple" && Capacitor.getPlatform() === "ios"));
  }

  async linkedProvider(): Promise<SignInProvider | null> {
    try {
      const { user } = await FirebaseAuthentication.getCurrentUser();
      const ids = user?.providerData.map((p) => p.providerId) ?? [];
      return ids.includes("google.com") ? "google" : ids.includes("apple.com") ? "apple" : null;
    } catch {
      return null;
    }
  }

  /**
   * Link the anonymous account to Google or Apple, keeping the same cloud save.
   * If that Google/Apple account already has a save (from another phone), sign
   * in to it instead and report "switched", so the caller loads that save.
   */
  async link(provider: SignInProvider): Promise<"linked" | "switched" | "failed"> {
    try {
      if (provider === "google") await FirebaseAuthentication.linkWithGoogle();
      else await FirebaseAuthentication.linkWithApple();
      return "linked";
    } catch (e) {
      const code = String((e as { code?: string }).code ?? "");
      if (!code.includes("credential-already-in-use") && !code.includes("already-linked")) return "failed";
      try {
        const res = provider === "google" ? await FirebaseAuthentication.signInWithGoogle() : await FirebaseAuthentication.signInWithApple();
        this.uid = Promise.resolve(res.user?.uid ?? null);
        return "switched";
      } catch {
        return "failed";
      }
    }
  }
}

function parseStack(stack: string): { fileName?: string; lineNumber?: number; methodName?: string }[] {
  return stack
    .split("\n")
    .slice(0, 20)
    .map((line) => {
      const m = line.match(/at (?:(.+?) \()?(.+?):(\d+):\d+\)?$/);
      return m ? { methodName: m[1] ?? "<anonymous>", fileName: m[2], lineNumber: Number(m[3]) } : { methodName: line.trim() };
    });
}
