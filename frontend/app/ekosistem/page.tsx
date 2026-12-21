import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Ekosistem Lumbung+",
  description:
    "Tiga pilar utama LUMBUNG+ untuk menciptakan pengelolaan organisasi dan operasional lapangan yang lebih terstruktur, terkoneksi, dan efektif.",
  keywords: [
    "Ekosistem Lumbung+",
    "tiga pilar Lumbung Plus",
    "Organization Management",
    "Field Operations",
    "Digital Integration",
  ],
  alternates: {
    canonical: "/ekosistem",
  },
  openGraph: {
    title: "Ekosistem Lumbung+ | Himpun Daya. Dongkrak Suara.",
    description:
      "Tiga pilar utama LUMBUNG+ untuk menciptakan pengelolaan organisasi dan operasional lapangan yang lebih terstruktur, terkoneksi, dan efektif.",
    url: "/ekosistem",
    locale: "id_ID",
  },
  twitter: {
    title: "Ekosistem Lumbung+ | Himpun Daya. Dongkrak Suara.",
    description:
      "Tiga pilar utama LUMBUNG+ untuk pengelolaan organisasi dan operasional lapangan.",
  },
};

export default function EkosistemPage() {
  return (
    <>
      <SectionPageJsonLd section="ekosistem" />
      <HomePageClient initialSection="ekosistem" />
    </>
  );
}
