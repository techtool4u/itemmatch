import "@fontsource/fredoka/500.css";
import "@fontsource/fredoka/600.css";
import "@fontsource/fredoka/700.css";
import "./styles.css";
import { SPRITE_DEFS } from "./art/sprites";
import { MockAdService } from "./services/ads";
import { MockIapService } from "./services/iap";
import { App } from "./ui/app";

document.body.insertAdjacentHTML("afterbegin", SPRITE_DEFS);
const root = document.getElementById("app")!;

// Test services for development. The store build swaps in AdMob and RevenueCat implementations.
const app = new App(root, new MockAdService(root), new MockIapService(root));
void app.showLoading();
