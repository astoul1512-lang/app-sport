import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  // En prod, l'app est servie sous /<nom du dépôt>/ : le déploiement fournit BASE_PATH.
  base: process.env.BASE_PATH ?? "/",
  define: {
    __APP_VERSION__: JSON.stringify(
      `${pkg.version}+${process.env.GITHUB_SHA?.slice(0, 7) ?? "dev"}`,
    ),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      manifest: {
        name: "Tanko",
        short_name: "Tanko",
        description: "Lecteur de mangas : tes PDF rangés, synchronisés, hors ligne.",
        lang: "fr",
        display: "standalone",
        background_color: "#f5d6da",
        theme_color: "#f5d6da",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Le moteur PDF et ses décodeurs sont précachés : l'import marche aussi hors connexion.
        globPatterns: ["**/*.{js,mjs,css,html,woff2,png}", "pdfjs/wasm/*.wasm"],
        maximumFileSizeToCacheInBytes: 6_000_000,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes("/pdfjs/"),
            handler: "CacheFirst",
            options: { cacheName: "pdfjs" },
          },
        ],
      },
    }),
  ],
  test: { include: ["src/**/*.test.ts"] },
});
