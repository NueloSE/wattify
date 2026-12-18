import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wattify",
    short_name: "Wattify",
    description: "Electricity for your home, paid for by the watt-hour.",
    start_url: "/home",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FBF6EE",
    theme_color: "#FBF6EE",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
