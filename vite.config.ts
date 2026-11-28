import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import pkg from "./package.json" with { type: "json" };

// En prod (GitHub Pages), l'app est servie sous /app-sport/ : le workflow de
// déploiement fournit BASE_PATH. En local et en CI, elle reste à la racine.
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(
      process.env.GITHUB_SHA
        ? `${pkg.version}+${process.env.GITHUB_SHA.slice(0, 7)}`
        : `${pkg.version}-dev`,
    ),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/apple-touch-icon.png"],
      manifest: {
        name: "App Sport",
        short_name: "App Sport",
        description: "Séances de sport guidées, course à pied et suivi de progression.",
        lang: "fr",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0F1115",
        theme_color: "#0F1115",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icons/icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
    }),
  ],
  test: {
    environment: "jsdom",
    setupFiles: ["src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/domain/**"],
    },
  },
});
