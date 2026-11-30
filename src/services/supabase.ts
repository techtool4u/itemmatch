import { Capacitor } from "@capacitor/core";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { SaveData } from "../meta/economy";
import type { Backend, EmailAccount, EventParams } from "./firebase";

/**
 * Supabase project. The publishable key is meant to ship inside apps: the
 * itemSort_ tables' row-level security decides what it can do (see
 * supabase/migrations). Override with VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.
 */
export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || "https://zbxqwaxggpdjsysrqnjv.supabase.co";
export const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || "sb_publishable_BCXy7MVrsJqh8naCvQWpsg_6EXouY3e";

const T = {
  saves: "itemSort_saves",
  config: "itemSort_config",
  events: "itemSort_events",
  errors: "itemSort_errors",
} as const;

const platform = Capacitor.getPlatform();
const version = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";

/**
 * Cloud save, remote config, analytics events and error reports on Supabase.
 * Every player gets an anonymous account on first launch. Adding an email
 * (with a 6-digit code) keeps the same account, so progress can be loaded on
 * another phone.
 */
export class SupabaseBackend implements Backend {
  readonly enabled = true;
  private db: SupabaseClient;
  private uid: Promise<string | null>;
  private queue: { name: string; params: EventParams; platform: string; app_version: string }[] = [];
  private flushTimer = 0;
  readonly email: EmailAccount;

  constructor(url = SUPABASE_URL, key = SUPABASE_KEY) {
    this.db = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
    this.uid = this.signIn();
    window.addEventListener("error", (e) => this.reportError(e.message, e.error?.stack));
    window.addEventListener("unhandledrejection", (e) => this.reportError(String(e.reason?.message ?? e.reason), e.reason?.stack));
    document.addEventListener("visibilitychange", () => document.hidden && void this.flushEvents());
    this.email = {
      linked: async () => {
        const { data } = await this.db.auth.getUser();
        return data.user && !data.user.is_anonymous ? (data.user.email ?? null) : null;
      },
      startLink: async (email) => {
        await this.uid;
        const { error } = await this.db.auth.updateUser({ email });
        return error ? friendly(error.message) : null;
      },
      confirmLink: async (email, code) => {
        const { error } = await this.db.auth.verifyOtp({ email, token: code, type: "email_change" });
        return error ? friendly(error.message) : null;
      },
      startRestore: async (email) => {
        const { error } = await this.db.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
        return error ? friendly(error.message) : null;
      },
      confirmRestore: async (email, code) => {
        const { data, error } = await this.db.auth.verifyOtp({ email, token: code, type: "email" });
        if (error || !data.user) return friendly(error?.message ?? "Sign-in failed");
        this.uid = Promise.resolve(data.user.id);
        return null;
      },
    };
  }

  private async signIn(): Promise<string | null> {
    try {
      const { data } = await this.db.auth.getSession();
      if (data.session?.user) return data.session.user.id;
      const res = await this.db.auth.signInAnonymously();
      if (res.error) throw res.error;
      return res.data.user?.id ?? null;
    } catch (e) {
      console.warn("Supabase sign-in failed:", (e as Error).message ?? JSON.stringify(e));
      return null;
    }
  }

  /** Events are batched and sent every 20 seconds, or when the app goes to the background. */
  log(name: string, params: EventParams = {}): void {
    this.queue.push({ name: name.slice(0, 64), params, platform, app_version: version });
    if (this.queue.length >= 25) void this.flushEvents();
    else if (!this.flushTimer) this.flushTimer = window.setTimeout(() => void this.flushEvents(), 20000);
  }

  private async flushEvents(): Promise<void> {
    window.clearTimeout(this.flushTimer);
    this.flushTimer = 0;
    if (!this.queue.length || !(await this.uid)) return;
    const batch = this.queue.splice(0, this.queue.length);
    const { error } = await this.db.from(T.events).insert(batch);
    if (error) console.warn("Event upload failed:", error.message);
  }

  private reported = 0;
  reportError(message: string, stack?: string): void {
    // A broken loop could report the same error thousands of times; cap it per session.
    if (++this.reported > 20) return;
    void this.uid.then((uid) => {
      if (!uid) return;
      void this.db.from(T.errors).insert({ message: (message || "Unknown error").slice(0, 2000), stack: stack?.slice(0, 8000) ?? null, platform, app_version: version });
    });
  }

  async fetchConfig(): Promise<string | null> {
    const { data, error } = await this.db.from(T.config).select("value").eq("key", "game_config").maybeSingle();
    if (error || !data) return null;
    return JSON.stringify(data.value);
  }

  async loadCloud(): Promise<SaveData | null> {
    const uid = await this.uid;
    if (!uid) return null;
    const { data, error } = await this.db.from(T.saves).select("data").eq("user_id", uid).maybeSingle();
    if (error || !data) return null;
    return data.data as SaveData;
  }

  async saveCloud(save: SaveData): Promise<void> {
    const uid = await this.uid;
    if (!uid) return;
    const now = new Date().toISOString();
    const { error } = await this.db.from(T.saves).upsert({
      user_id: uid,
      data: save,
      level: save.level,
      saved_at: new Date(save.savedAt || Date.now()).toISOString(),
      updated_at: now,
    });
    if (error) console.warn("Cloud save failed:", error.message);
  }

  // Google/Apple linking is the Firebase path; Supabase uses email codes (see `email`).
  signInProviders() {
    return [];
  }
  async linkedProvider() {
    return null;
  }
  async link() {
    return "failed" as const;
  }

  /** For tests and the console: who is signed in. */
  userId(): Promise<string | null> {
    return this.uid;
  }
}

function friendly(msg: string): string {
  if (/rate limit|too many/i.test(msg)) return "Too many tries. Please wait a few minutes.";
  if (/expired|invalid/i.test(msg)) return "That code is wrong or has expired.";
  if (/signups not allowed|not found|user not found/i.test(msg)) return "No saved progress for that email.";
  if (/already/i.test(msg)) return "That email is already used by another player.";
  return msg;
}
