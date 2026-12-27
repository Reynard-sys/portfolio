/// <reference types="@capacitor/background-runner" />
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "dev.portfolio.admin",
  appName: "Portfolio",
  webDir: "out",
  plugins: {
    BackgroundRunner: { label: "dev.portfolio.admin.alerts", src: "runners/alerts.js", event: "check", repeat: true, interval: 30, autoStart: true },
  },
};
export default config;
