import { existsSync, readFileSync } from "node:fs";
import type { CapacitorConfig } from "@capacitor/cli";

// Every Capacitor plugin in package.json.
const deps = Object.keys(JSON.parse(readFileSync("package.json", "utf8")).dependencies ?? {});
const plugins = deps.filter((d) => d.startsWith("@capacitor") && !["@capacitor/core", "@capacitor/android", "@capacitor/ios", "@capacitor/cli"].includes(d)).concat(deps.filter((d) => d.startsWith("@revenuecat/")));
const firebase = plugins.filter((p) => p.startsWith("@capacitor-firebase/"));
const others = plugins.filter((p) => !firebase.includes(p));

// Firebase plugins start Firebase as the app opens and crash without its config
// file, so each platform only gets them once that file is in place.
const androidFirebase = existsSync("android/app/google-services.json");
const iosFirebase = existsSync("ios/App/App/GoogleService-Info.plist");

const config: CapacitorConfig = {
  // Change this to your own reverse-domain id before the first store upload; it can't change afterwards.
  appId: "com.techtool4u.pantrypop",
  appName: "Pantry Pop",
  webDir: "dist",
  backgroundColor: "#f8d6bd",
  android: { backgroundColor: "#f8d6bd", includePlugins: androidFirebase ? plugins : others },
  ios: { backgroundColor: "#f8d6bd", contentInset: "never", includePlugins: iosFirebase ? plugins : others },
  plugins: {
    FirebaseAuthentication: {
      // Sign-in happens natively so Firestore and Crashlytics see the same user.
      skipNativeAuth: false,
      providers: ["google.com", "apple.com"],
    },
  },
};

export default config;
