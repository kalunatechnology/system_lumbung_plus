import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lumbung+ | Himpun Daya. Dongkrak Suara.",
    short_name: "Lumbung+",
    description:
      "Ekosistem terpadu untuk mengelola organisasi, menghubungkan sumber daya, dan mengoptimalkan operasional lapangan.",
    start_url: "/",
    display: "standalone",
    background_color: "#34383D",
    theme_color: "#34383D",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/favicon-48x48.png",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/favicon-96x96.png",
        sizes: "96x96",
        type: "image/png",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
