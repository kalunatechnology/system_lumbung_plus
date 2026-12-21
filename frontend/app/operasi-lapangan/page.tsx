import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Field Operations",
  description:
    "Pengelolaan aktivitas dan kebutuhan operasional lapangan mencakup koordinasi tim, distribusi tugas, mobilisasi personel, logistik, dan pemantauan wilayah.",
  keywords: [
    "Field Operations",
    "Operasi Lapangan Lumbung+",
    "koordinasi tim lapangan",
    "mobilisasi personel dan logistik",
  ],
  alternates: {
    canonical: "/operasi-lapangan",
  },
  openGraph: {
    title: "Field Operations | Lumbung+",
    description:
      "Pengelolaan aktivitas dan kebutuhan operasional lapangan mencakup koordinasi tim, distribusi tugas, mobilisasi personel, logistik, dan pemantauan wilayah.",
    url: "/operasi-lapangan",
    locale: "id_ID",
  },
  twitter: {
    title: "Field Operations | Lumbung+",
    description:
      "Pengelolaan aktivitas dan kebutuhan operasional lapangan terintegrasi di Lumbung+.",
  },
};

export default function OperasiLapanganPage() {
  return (
    <>
      <SectionPageJsonLd section="operasi-lapangan" />
      <HomePageClient initialSection="pilar-lapangan" />
    </>
  );
}
