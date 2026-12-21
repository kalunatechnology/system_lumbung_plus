import JsonLd from "@/components/seo/JsonLd";
import { BRAND } from "@/lib/seo/brand";

const SECTIONS = {
  "tentang-kami": {
    path: "/tentang-kami",
    title: "Tentang Kami",
    type: "AboutPage",
    description:
      "LUMBUNG+ adalah ekosistem manajemen organisasi dan operasional lapangan terpadu untuk mengintegrasikan SDM, teknologi, dan aktivitas lintas wilayah.",
    ancestors: [] as { name: string; path: string }[],
  },
  ekosistem: {
    path: "/ekosistem",
    title: "Ekosistem Lumbung+",
    type: "ItemPage",
    description:
      "Tiga pilar utama LUMBUNG+ untuk menciptakan pengelolaan organisasi dan operasional lapangan yang lebih terstruktur, terkoneksi, dan efektif.",
    ancestors: [] as { name: string; path: string }[],
  },
  fitur: {
    path: "/fitur",
    title: "Fitur Platform",
    type: "ItemPage",
    description:
      "Kampanye berbasis data dengan Dasbor Umum real-time, Manajemen Tim, Perencanaan Sumber Daya, Peta Logistik, serta Pusat Laporan dan Audit.",
    ancestors: [] as { name: string; path: string }[],
  },
  "manajemen-organisasi": {
    path: "/manajemen-organisasi",
    title: "Organization Management",
    type: "ItemPage",
    description:
      "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi, mulai dari kelembagaan, keanggotaan, pendataan personel, hingga pembagian peran.",
    ancestors: [{ name: "Ekosistem Lumbung+", path: "/ekosistem" }],
  },
  "operasi-lapangan": {
    path: "/operasi-lapangan",
    title: "Field Operations",
    type: "ItemPage",
    description:
      "Pengelolaan aktivitas dan kebutuhan operasional lapangan mencakup koordinasi tim, distribusi tugas, mobilisasi personel, logistik, dan pemantauan wilayah.",
    ancestors: [{ name: "Ekosistem Lumbung+", path: "/ekosistem" }],
  },
  "integrasi-digital": {
    path: "/integrasi-digital",
    title: "Digital Integration",
    type: "ItemPage",
    description:
      "Integrasi teknologi dan informasi dalam satu ekosistem digital untuk mendukung pertukaran data, pemantauan kinerja, dan pengambilan keputusan terukur.",
    ancestors: [{ name: "Ekosistem Lumbung+", path: "/ekosistem" }],
  },
  kontak: {
    path: "/kontak",
    title: "Kontak & Platform",
    type: "ContactPage",
    description:
      "Hubungi tim LUMBUNG+ di Menara Rajawali Jakarta atau akses platform ekosistem terpadu untuk pengelolaan organisasi dan operasional lapangan.",
    ancestors: [] as { name: string; path: string }[],
  },
} as const;

export type SectionKey = keyof typeof SECTIONS;

export default function SectionPageJsonLd({ section }: { section: SectionKey }) {
  const page = SECTIONS[section];
  const url = `${BRAND.url}${page.path}`;
  const crumbs = [
    { name: "Beranda", path: "/" },
    ...page.ancestors,
    { name: page.title, path: page.path },
  ];

  return (
    <JsonLd
      id={`section-schema-${section}`}
      data={{
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            "@id": `${url}#breadcrumb`,
            itemListElement: crumbs.map(({ name, path }, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name,
              item: `${BRAND.url}${path === "/" ? "" : path}`,
            })),
          },
          {
            "@type": page.type,
            "@id": `${url}#webpage`,
            url,
            name: `${page.title} | ${BRAND.name}`,
            description: page.description,
            isPartOf: {
              "@id": `${BRAND.url}/#website`,
            },
            about: {
              "@id": `${BRAND.url}/#organization`,
            },
            breadcrumb: {
              "@id": `${url}#breadcrumb`,
            },
            inLanguage: "id-ID",
          },
        ],
      }}
    />
  );
}
