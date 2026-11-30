import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  // Change this to your own reverse-domain id before the first store upload; it can't change afterwards.
  appId: "com.techtool4u.pantrypop",
  appName: "Pantry Pop",
  webDir: "dist",
  backgroundColor: "#f8d6bd",
  android: { backgroundColor: "#f8d6bd" },
  ios: { backgroundColor: "#f8d6bd", contentInset: "never" },
};

export default config;
