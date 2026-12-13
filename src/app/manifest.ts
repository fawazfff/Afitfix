import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Afitfix",
    short_name: "Afitfix",
    description: "Report campus issues at AFIT and follow their progress.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#174ea6",
    icons: [{ src: "/afit-crest.png", sizes: "96x96", type: "image/png", purpose: "any" }],
  };
}
