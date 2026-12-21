import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Kontak & Platform",
  description:
    "Hubungi tim LUMBUNG+ di Menara Rajawali Jakarta atau akses platform ekosistem terpadu untuk pengelolaan organisasi dan operasional lapangan.",
  keywords: [
    "Kontak Lumbung+",
    "Masuk Platform Lumbung+",
    "Menara Rajawali Jakarta Lumbung Plus",
    "corporate@lumbungplus.com",
  ],
  alternates: {
    canonical: "/kontak",
  },
  openGraph: {
    title: "Kontak & Platform | Lumbung+",
    description:
      "Hubungi tim LUMBUNG+ di Menara Rajawali Jakarta atau akses platform ekosistem terpadu untuk pengelolaan organisasi dan operasional lapangan.",
    url: "/kontak",
    locale: "id_ID",
  },
  twitter: {
    title: "Kontak & Platform | Lumbung+",
    description:
      "Hubungi tim LUMBUNG+ di Jakarta atau akses platform ekosistem terpadu.",
  },
};

export default function KontakPage() {
  return (
    <>
      <SectionPageJsonLd section="kontak" />
      <HomePageClient initialSection="kontak" />
    </>
  );
}
