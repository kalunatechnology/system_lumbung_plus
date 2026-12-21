import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import FiturPageClient from "@/components/pages/FiturPageClient";

export const metadata: Metadata = {
  title: "Fitur Platform",
  description:
    "Kampanye berbasis data dengan Dasbor Umum real-time, Manajemen Tim, Perencanaan Sumber Daya, Peta Logistik, serta Pusat Laporan dan Audit di Lumbung+.",
  keywords: [
    "Fitur Lumbung+",
    "Kampanye Berbasis Data",
    "Dasbor Umum Lumbung Plus",
    "Manajemen Tim Lapangan",
    "Perencanaan Sumber Daya",
    "Database Bank",
    "Pusat Laporan dan Audit",
  ],
  alternates: {
    canonical: "/fitur",
  },
  openGraph: {
    title: "Fitur Platform | Lumbung+",
    description:
      "Kampanye berbasis data dengan Dasbor Umum real-time, Manajemen Tim, Perencanaan Sumber Daya, Peta Logistik, serta Pusat Laporan dan Audit.",
    url: "/fitur",
    locale: "id_ID",
  },
  twitter: {
    title: "Fitur Platform | Lumbung+",
    description:
      "Kampanye berbasis data dengan Dasbor Umum real-time, Manajemen Tim, dan Manajemen Logistik di Lumbung+.",
  },
};

export default function FiturPage() {
  return (
    <>
      <SectionPageJsonLd section="fitur" />
      <FiturPageClient />
    </>
  );
}
