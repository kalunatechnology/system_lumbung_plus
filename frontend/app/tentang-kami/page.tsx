import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Tentang Kami",
  description:
    "LUMBUNG+ adalah ekosistem manajemen organisasi dan operasional lapangan terpadu untuk mengintegrasikan SDM, teknologi, dan aktivitas lintas wilayah.",
  keywords: [
    "Tentang Lumbung+",
    "Lumbung Plus",
    "ekosistem manajemen organisasi",
    "platform operasional lapangan",
    "manajemen sumber daya kolektif",
  ],
  alternates: {
    canonical: "/tentang-kami",
  },
  openGraph: {
    title: "Tentang Kami | Lumbung+",
    description:
      "LUMBUNG+ adalah ekosistem manajemen organisasi dan operasional lapangan terpadu untuk mengintegrasikan SDM, teknologi, dan aktivitas lintas wilayah.",
    url: "/tentang-kami",
    locale: "id_ID",
  },
  twitter: {
    title: "Tentang Kami | Lumbung+",
    description:
      "LUMBUNG+ adalah ekosistem manajemen organisasi dan operasional lapangan terpadu.",
  },
};

export default function TentangKamiPage() {
  return (
    <>
      <SectionPageJsonLd section="tentang-kami" />
      <HomePageClient initialSection="tentang-kami" />
    </>
  );
}
