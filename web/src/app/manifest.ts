import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyStats",
    short_name: "MyStats",
    description: "Diário alimentar",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FFF4E6",
    theme_color: "#FFB020",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
