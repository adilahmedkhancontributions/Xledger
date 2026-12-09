import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "XLedger",
    short_name: "XLedger",
    description: "Office dues, group orders and trips.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#007aff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
