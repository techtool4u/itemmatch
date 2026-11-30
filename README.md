# Pantry Pop

A goods-sorting puzzle game for iOS and Android. Drag goods between shelf slots, line up three of the same item to clear them, and empty the cabinet before the timer runs out. Free to play, earning from rewarded, interstitial and banner ads plus in-app purchases.

![Game screen mockups](docs/screenshots/all-screens.png)

## Play it in a browser

```bash
npm install
```

```bash
npm run dev
```

Open the printed address on your phone or in a browser's phone view. Add `?level=25` to the address to jump to a level. In the browser, ads and purchases are test versions that never charge or contact an ad network.

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests: rules, obstacles, level generator, economy, ad rules, season pass, cards |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production web build in `dist/` |

## What's in the game

- **Core puzzle:** shelves with 3 front slots and rows waiting behind. Drag (or tap, then tap) a good onto an empty slot. Three of a kind clears and the next row slides forward.
- **Levels:** built from the level number, so everyone gets the same layout. A solver proves every level can be won before it's used. Every 5th level is hard.
- **Obstacles, introduced one at a time:**
  - Level 10, ice: a frozen good can't move but can still be matched in place. It thaws after 2 matches anywhere.
  - Level 20, chains: the shelf opens after a number of matches, or straight away for one rewarded ad.
  - Level 35, mystery shelves: the waiting rows are hidden behind "?" boxes.
  - Level 50, conveyors: the front row shifts one slot every 6 seconds.
- **Boosters:** Hint, Shuffle, Freeze (10 seconds) and Magnet (clears a set). With none left, buy 3 for coins or watch an ad for 1.
- **Lose states:** out of time (ad for +30s, coins for +60s at rising prices, or give up) and no space left (magnet or give up).
- **Economy:** coins, 5 lives that regrow every 30 minutes, stars per level, all saved on the device.
- **Pantry Pass:** a monthly season of 30 tiers. Each win earns 1 ticket plus your stars; 5 tickets fill a tier. A free track for everyone, and a Gold track unlocked by the `pass_gold` purchase, including tiers already reached.
- **Card collection:** 4 albums of 6 cards. Every 5th win earns a pack of 3 cards, and the pass gives more. Duplicates turn into coins, finished albums pay out, and drop odds are shown in the album (store rules require this for random packs). Packs can't be bought.
- **Sound and vibration:** sound effects and a soft music loop generated in code (no audio files), plus vibration through the native Haptics plugin. Each can be switched off in Settings.
- **Ads:** rewarded ads (optional, capped per placement per day), interstitials only from level 20 and at most one per 3 minutes, a banner on the home screen only. Remove Ads turns off interstitials and banners.
- **Shop:** No Ads + Starter bundle, Remove Ads, Starter Pack (one time), coin packs, Booster Chest, free coins for an ad, Restore purchases.
- **Pantry Club ($9.99/month subscription):** no interstitial or banner ads, 300 coins and 60 minutes of unlimited lives every day (given automatically on the home screen), and Pass Gold every season. The club screen shows the price, renewal terms, Manage subscription and Restore before anyone pays, as the stores require.
- **Weekly Race (from level 10):** join any time in the week, then be first of five shops to win 10 levels. Rewards for 1st to 5th. The four rivals are shop characters with their own pace, and the race screen says they aren't real players.
- **Firebase (once you add your config files):** analytics events (levels, boosters, ads, purchases, race, club), Crashlytics crash and error reports, Remote Config to change prices, rewards and ad limits without an update (one JSON value, `game_config`, matching the shape of `CONFIG` in `src/meta/config.ts`), and cloud save in Firestore. Players get an anonymous account automatically and can link Google (or Apple on iPhone) in Settings to keep progress on a new phone.

## Phone apps (Capacitor)

The game is wrapped as native apps with Capacitor. The `android/` and `ios/` folders are the native projects.

```bash
npm run build
```

```bash
npx cap sync
```

Then open the native project:

```bash
npx cap open android
```

```bash
npx cap open ios
```

Android Studio builds the Android app. Xcode, on a Mac, builds the iOS app.

GitHub Actions (`.github/workflows/ci.yml`) runs the tests and builds an Android debug APK and an iOS simulator build on every push to `main` and on pull requests. The APK is attached to each run as a download.

### What you need to set up before a store release

The code is ready, but these need your own accounts:

1. **App id:** change `appId` in `capacitor.config.ts` (now `com.techtool4u.pantrypop`) to your own before the first upload. It can't change later.
2. **AdMob** (admob.google.com): create the app for each platform and three ad units (banner, interstitial, rewarded). Put the app ids in `android/app/src/main/AndroidManifest.xml` and `ios/App/App/Info.plist` (both now hold Google's public test ids). Put the ad unit ids in `.env.production` (see `.env.example`). Until then, phones show Google's test ads, which never pay out.
3. **RevenueCat** (revenuecat.com): connect App Store Connect and Google Play, create the products below in both stores, and put the public SDK keys in `.env.production`. Without a key, the app uses the test store.

| Product id | Type | Price |
| --- | --- | --- |
| `remove_ads_starter` | Non-consumable | $6.99 |
| `remove_ads` | Non-consumable | $4.99 |
| `starter_pack` | Consumable (one time in game) | $1.99 |
| `coins_1000` / `coins_5500` / `coins_12000` | Consumable | $1.99 / $9.99 / $19.99 |
| `booster_chest` | Consumable | $4.99 |
| `pass_gold` | Consumable (one season) | $7.99 |
| `club_monthly` | Auto-renewing subscription, 1 month | $9.99 |

In RevenueCat, create an entitlement called `club` and attach `club_monthly` to it. The app checks that entitlement to know whether Pantry Club is active.

4. **Firebase** (console.firebase.google.com): create a project, then add an Android app (package `com.techtool4u.pantrypop`, or your own id) and an iOS app.
   - Put `google-services.json` in `android/app/` and `GoogleService-Info.plist` in `ios/App/App/` (add it to the App target in Xcode). The Firebase plugins are only built into each app once its file is there, so run `npx cap sync` afterwards.
   - Turn on Analytics, Crashlytics, Remote Config, Firestore and Authentication (Anonymous sign-in, plus Google and Apple if you want account linking).
   - Deploy the security rules in `firestore.rules`, which let each player read and write only their own save.
   - For Google sign-in on Android, add your app's SHA-1 fingerprint in the Firebase console. For Apple sign-in, enable the Sign in with Apple capability in Xcode. Then set `VITE_FIREBASE_SIGNIN=google,apple` in `.env.production`.
   - Optional: add a Remote Config parameter `game_config` with JSON overrides, for example `{"rewards":{"winCoins":50}}`. Unknown keys and wrong types are ignored.
5. **Legal links:** put your Terms of Use and Privacy Policy URLs in `LEGAL` in `src/meta/config.ts`. They show on the subscription screen, and Apple requires them there.
6. **Signing:** a release keystore for Google Play, and an Apple Developer account with signing set up in Xcode.
7. **Store listings:** screenshots, a privacy policy URL, the age rating, and the data-safety and privacy-label answers (AdMob collects device identifiers for ads).

## Backend (Supabase)

Cloud saves, remote config, analytics events and error reports live in the Supabase project `zbxqwaxggpdjsysrqnjv` (named "carpool"). The game's tables all start with `itemSort_`, so they sit alongside the carpool tables without touching them:

| Table | What's in it | Who can do what with the app's publishable key |
| --- | --- | --- |
| `itemSort_saves` | One cloud save per player (JSON), with level and time | Each player reads and writes only their own row |
| `itemSort_config` | Remote config. The `game_config` row holds JSON overrides for `CONFIG` in `src/meta/config.ts` | Anyone can read; only you change it (SQL editor or dashboard) |
| `itemSort_events` | Analytics events (level start/complete/fail, boosters, ads, purchases, race, club) | Players can add their own; nobody can read them through the app |
| `itemSort_errors` | Error reports from the game | Same as events |

The schema and security rules are in `supabase/migrations/`. To apply them to a project: `SUPABASE_ACCESS_TOKEN=sbp_... node tools/supabase-setup.mjs`.

- **Accounts:** every player gets an anonymous account on first launch. In Settings they can add an email ("Save progress with email") and later load that progress on another phone ("Load saved progress"), each confirmed with a 6-digit code.
- **Email codes need a template change.** Supabase sends the code only if the Magic Link and Change Email Address templates include `{{ .Token }}`. Those templates are shared by every app in the project, and they're currently set up for the carpool app, so they weren't changed. Either add a line like `Or enter this code: {{ .Token }}` to both templates (Authentication → Emails), or move the game to its own Supabase project and run the setup script with `--email-templates`. Supabase's built-in email sender also only allows a few emails per hour, so set up your own SMTP before launch.
- **Changing game numbers without an update:** in the SQL editor, for example `update "itemSort_config" set value = '{"rewards":{"winCoins":50}}' where key = 'game_config';`. Unknown keys and wrong types are ignored.
- **Firebase is optional now.** If you add Firebase config files later, Firebase Analytics and Crashlytics run alongside Supabase.
- To point the game at a different project, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Code layout

| Path | What's in it |
| --- | --- |
| `src/core/` | Pure game rules: board, moves, obstacles, level generator, solver, boosters. No browser code. |
| `src/meta/` | Prices, caps and products (`config.ts`), coins and lives (`economy.ts`), ad rules, season pass, cards, saving. |
| `src/services/` | `AdService` and `IapService` with test versions (`ads.ts`, `iap.ts`), AdMob and RevenueCat versions (`native.ts`), Supabase (`supabase.ts`), Firebase (`firebase.ts`), sound and vibration (`feedback.ts`). |
| `src/ui/` | Screens: loading, home, gameplay, shop, pass, album, settings. |
| `src/art/` | All goods, icons and the mascot as SVG. All brands are made up. |
| `resources/` | App icon and splash source images. |
| `android/`, `ios/` | Native projects. |
| `docs/` | Game plan and screen mockups. |

## Game plan

The full plan is in [`docs/game-plan.html`](docs/game-plan.html).

All names, characters, art and levels must be original. Never use real brands on packaging.
