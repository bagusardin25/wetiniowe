import type { MetadataRoute } from "next";

/**
 * "Add to Home screen" gives WetinIOwe its own icon and a full-screen window on a phone.
 * No service worker: a cached old version must never be what someone sees after an update.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WetinIOwe — your inflow no be your income",
    short_name: "WetinIOwe",
    description: "Turn a Nigerian bank statement into a 2026 personal income tax estimate under the Nigeria Tax Act 2025.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f1e7",
    theme_color: "#f6f1e7",
    lang: "en-NG",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
