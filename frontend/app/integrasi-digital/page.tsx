import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Digital Integration",
  description:
    "Integrasi teknologi dan informasi dalam satu ekosistem digital untuk mendukung pertukaran data, pemantauan kinerja, dan pengambilan keputusan terukur.",
  keywords: [
    "Digital Integration",
    "Integrasi Digital Lumbung+",
    "pelaporan aktivitas terukur",
    "pemantauan kinerja organisasi",
  ],
  alternates: {
    canonical: "/integrasi-digital",
  },
  openGraph: {
    title: "Digital Integration | Lumbung+",
    description:
      "Integrasi teknologi dan informasi dalam satu ekosistem digital untuk mendukung pertukaran data, pemantauan kinerja, dan pengambilan keputusan terukur.",
    url: "/integrasi-digital",
    locale: "id_ID",
  },
  twitter: {
    title: "Digital Integration | Lumbung+",
    description:
      "Integrasi teknologi dan informasi dalam satu ekosistem digital Lumbung+.",
  },
};

export default function IntegrasiDigitalPage() {
  return (
    <>
      <SectionPageJsonLd section="integrasi-digital" />
      <HomePageClient initialSection="pilar-digital" />
    </>
  );
}
