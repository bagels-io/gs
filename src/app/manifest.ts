import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GS Duel",
    short_name: "GS Duel",
    description: "A two-player duel on single-solution Genius Square puzzles",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0f1729",
    theme_color: "#0f1729",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // The board sits inside the maskable safe zone, so the same art works.
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
