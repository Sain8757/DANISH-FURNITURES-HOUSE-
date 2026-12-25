import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.danishfurniturehouse.billing",
  appName: "Danish Furniture House",
  webDir: "out",
  android: {
    allowMixedContent: true,
  },
};

export default config;
