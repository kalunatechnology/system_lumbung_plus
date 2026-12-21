import type { Metadata } from "next";
import SectionPageJsonLd from "@/components/seo/SectionPageJsonLd";
import HomePageClient from "@/components/HomePageClient";

export const metadata: Metadata = {
  title: "Organization Management",
  description:
    "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi, mulai dari kelembagaan, keanggotaan, pendataan personel, hingga pembagian peran.",
  keywords: [
    "Organization Management",
    "Manajemen Organisasi Lumbung+",
    "kelembagaan dan keanggotaan",
    "pendataan personel",
  ],
  alternates: {
    canonical: "/manajemen-organisasi",
  },
  openGraph: {
    title: "Organization Management | Lumbung+",
    description:
      "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi, mulai dari kelembagaan, keanggotaan, pendataan personel, hingga pembagian peran.",
    url: "/manajemen-organisasi",
    locale: "id_ID",
  },
  twitter: {
    title: "Organization Management | Lumbung+",
    description:
      "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi di Lumbung+.",
  },
};

export default function ManajemenOrganisasiPage() {
  return (
    <>
      <SectionPageJsonLd section="manajemen-organisasi" />
      <HomePageClient initialSection="pilar-organisasi" />
    </>
  );
}
