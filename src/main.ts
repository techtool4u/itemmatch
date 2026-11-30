import "@fontsource/fredoka/500.css";
import "@fontsource/fredoka/600.css";
import "@fontsource/fredoka/700.css";
import "./styles.css";
import { EXTRA_DEFS } from "./art/extra";
import { SPRITE_DEFS } from "./art/sprites";
import { MockAdService, type AdService } from "./services/ads";
import { MockIapService, type IapService } from "./services/iap";
import { FirebaseBackend, NoBackend } from "./services/firebase";
import { AdMobService, RevenueCatService, isNative } from "./services/native";
import { App } from "./ui/app";

document.body.insertAdjacentHTML("afterbegin", SPRITE_DEFS + EXTRA_DEFS);
const root = document.getElementById("app")!;

// On a phone: real AdMob ads (Google's test units until your own ids are set) and
// RevenueCat purchases when its key is configured. In a browser: test ads and a test store.
const native = isNative();
const ads: AdService = native ? new AdMobService() : new MockAdService(root);
const iap: IapService = native && RevenueCatService.hasKey() ? new RevenueCatService() : new MockIapService(root);
// Firebase only when its plugins were built into the app (they need google-services.json / GoogleService-Info.plist).
const backend = FirebaseBackend.available() ? new FirebaseBackend() : new NoBackend();
const app = new App(root, ads, iap, native, backend);
void app.showLoading();
