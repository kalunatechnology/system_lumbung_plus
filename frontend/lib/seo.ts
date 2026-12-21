import { BRAND } from "@/lib/seo/brand";

/**
 * 6 Primary Sitelinks for Lumbung+ (Google SERP 6-Pack Sitelinks Target).
 * Descriptions are concise (110–155 characters) so Google displays them
 * cleanly without awkward truncation.
 */
export const SITE_NAVIGATION_ITEMS = [
  {
    name: "Tentang Kami",
    href: "/tentang-kami",
    sectionId: "tentang-kami",
    description:
      "LUMBUNG+ adalah ekosistem manajemen organisasi dan operasional lapangan terpadu untuk mengintegrasikan SDM, teknologi, dan aktivitas lintas wilayah.",
  },
  {
    name: "Ekosistem Lumbung+",
    href: "/ekosistem",
    sectionId: "ekosistem",
    description:
      "Tiga pilar utama LUMBUNG+ untuk menciptakan pengelolaan organisasi dan operasional lapangan yang lebih terstruktur, terkoneksi, dan efektif.",
  },
  {
    name: "Fitur Platform",
    href: "/fitur",
    sectionId: "fitur",
    description:
      "Kampanye berbasis data dengan Dasbor Umum real-time, Manajemen Tim, Perencanaan Sumber Daya, Peta Logistik, serta Pusat Laporan dan Audit.",
  },
  {
    name: "Organization Management",
    href: "/manajemen-organisasi",
    sectionId: "pilar-organisasi",
    description:
      "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi, mulai dari kelembagaan, keanggotaan, pendataan personel, hingga pembagian peran.",
  },
  {
    name: "Field Operations",
    href: "/operasi-lapangan",
    sectionId: "pilar-lapangan",
    description:
      "Pengelolaan aktivitas dan kebutuhan operasional lapangan mencakup koordinasi tim, distribusi tugas, mobilisasi personel, logistik, dan pemantauan wilayah.",
  },
  {
    name: "Digital Integration",
    href: "/integrasi-digital",
    sectionId: "pilar-digital",
    description:
      "Integrasi teknologi dan informasi dalam satu ekosistem digital untuk mendukung pertukaran data, pemantauan kinerja, dan pengambilan keputusan terukur.",
  },
  {
    name: "Kontak & Platform",
    href: "/kontak",
    sectionId: "kontak",
    description:
      "Hubungi tim LUMBUNG+ di Menara Rajawali Jakarta atau akses platform ekosistem terpadu untuk pengelolaan organisasi dan operasional lapangan.",
  },
] as const;

export type NavigationItem = (typeof SITE_NAVIGATION_ITEMS)[number];

export type BreadcrumbItem = {
  name: string;
  path?: string;
  url?: string;
  href?: string;
};

/**
 * Builds standardized BreadcrumbList Schema for Google Search Console & SERP.
 */
export function buildBreadcrumbJsonLd(items?: BreadcrumbItem[]) {
  const defaultItems: BreadcrumbItem[] = [{ name: "Beranda", path: "/" }];

  const sourceItems = items && items.length > 0 ? items : defaultItems;
  const hasHome =
    sourceItems[0]?.name.toLowerCase() === "beranda" ||
    sourceItems[0]?.name.toLowerCase() === "home" ||
    sourceItems[0]?.path === "/" ||
    sourceItems[0]?.href === "/";
  const allItems: BreadcrumbItem[] = hasHome
    ? sourceItems
    : [{ name: "Beranda", path: "/" }, ...sourceItems];

  return {
    "@type": "BreadcrumbList",
    "@id": `${BRAND.url}/#breadcrumb`,
    itemListElement: allItems.map((item, index) => {
      const path = item.path ?? item.href ?? "";
      const targetUrl = item.url
        ? item.url
        : path.startsWith("http")
        ? path
        : `${BRAND.url}${path === "/" ? "" : path}`;

      return {
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: targetUrl,
      };
    }),
  };
}

/**
 * Builds SiteNavigationElement Schema specifically designed to guide Googlebot
 * into forming the structured 6-Pack Sitelinks SERP snippet layout.
 */
export function buildSiteNavigationElementJsonLd() {
  return SITE_NAVIGATION_ITEMS.map((item) => ({
    "@type": "SiteNavigationElement",
    "@id": `${BRAND.url}${item.href}#navigation`,
    name: item.name,
    url: `${BRAND.url}${item.href}`,
    description: item.description,
  }));
}

/**
 * Builds Organization & SoftwareApplication Schema Root Entity with stable @id graph.
 */
export function buildOrganizationJsonLd() {
  return {
    "@type": ["Organization", "LocalBusiness", "ProfessionalService"],
    "@id": `${BRAND.url}/#organization`,
    name: BRAND.name,
    legalName: BRAND.legalName,
    alternateName: BRAND.alternateNames,
    url: BRAND.url,
    foundingDate: BRAND.foundingDate,
    logo: {
      "@type": "ImageObject",
      "@id": `${BRAND.url}/#logo`,
      url: BRAND.logo,
      caption: BRAND.name,
    },
    image: BRAND.heroImage,
    description: BRAND.description,
    telephone: BRAND.phone,
    email: BRAND.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: BRAND.address.streetAddress,
      addressLocality: BRAND.address.addressLocality,
      addressRegion: BRAND.address.addressRegion,
      postalCode: BRAND.address.postalCode,
      addressCountry: BRAND.address.addressCountry,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: BRAND.geo.latitude,
      longitude: BRAND.geo.longitude,
    },
    hasMap: BRAND.hasMap,
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "09:00",
        closes: "17:00",
      },
    ],
    areaServed: BRAND.areaServed,
    knowsAbout: BRAND.knowsAbout,
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: BRAND.phone,
        email: BRAND.email,
        contactType: "customer service",
        areaServed: ["ID"],
        availableLanguage: ["Indonesian", "English"],
      },
    ],
    hasOfferCatalog: buildOfferCatalogJsonLd(),
  };
}

/**
 * Builds OfferCatalog Schema representing the 3 core ecosystem pillars of Lumbung+.
 */
export function buildOfferCatalogJsonLd() {
  return {
    "@type": "OfferCatalog",
    name: "Ekosistem Terpadu Lumbung Plus",
    itemListElement: [
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          "@id": `${BRAND.url}/#pillar-organization-management`,
          name: "Organization Management (Manajemen Organisasi)",
          description:
            "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi, mulai dari kelembagaan, keanggotaan, pendataan personel, hingga pembagian peran dan tanggung jawab.",
          provider: { "@id": `${BRAND.url}/#organization` },
          url: `${BRAND.url}/manajemen-organisasi`,
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          "@id": `${BRAND.url}/#pillar-field-operations`,
          name: "Field Operations (Operasi Lapangan)",
          description:
            "Pengelolaan aktivitas dan kebutuhan operasional lapangan yang mencakup koordinasi tim, distribusi tugas, mobilisasi personel, pengelolaan logistik, serta pemantauan aktivitas di berbagai wilayah.",
          provider: { "@id": `${BRAND.url}/#organization` },
          url: `${BRAND.url}/operasi-lapangan`,
        },
      },
      {
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          "@id": `${BRAND.url}/#pillar-digital-integration`,
          name: "Digital Integration (Integrasi Digital)",
          description:
            "Integrasi teknologi dan informasi dalam satu ekosistem digital untuk mendukung pertukaran data, pemantauan kinerja, pelaporan aktivitas, serta pengambilan keputusan yang lebih terukur.",
          provider: { "@id": `${BRAND.url}/#organization` },
          url: `${BRAND.url}/integrasi-digital`,
        },
      },
    ],
  };
}

/**
 * Builds WebSite Schema with publisher connection, hasPart sitelinks mapping,
 * and SearchAction Sitelinks Searchbox.
 */
export function buildWebSiteJsonLd() {
  return {
    "@type": "WebSite",
    "@id": `${BRAND.url}/#website`,
    url: `${BRAND.url}/`,
    name: BRAND.name,
    alternateName: BRAND.alternateNames,
    description: BRAND.description,
    publisher: {
      "@id": `${BRAND.url}/#organization`,
    },
    inLanguage: "id-ID",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${BRAND.url}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
    hasPart: SITE_NAVIGATION_ITEMS.map((item) => ({
      "@type": "WebPage",
      "@id": `${BRAND.url}${item.href}#webpage`,
      name: item.name,
      url: `${BRAND.url}${item.href}`,
      description: item.description,
    })),
  };
}

/**
 * Builds SoftwareApplication Schema for the Lumbung+ digital platform.
 */
export function buildSoftwareApplicationJsonLd() {
  return {
    "@type": "SoftwareApplication",
    "@id": `${BRAND.url}/#platform`,
    name: "Lumbung+ Platform",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: BRAND.url,
    description: BRAND.description,
    provider: {
      "@id": `${BRAND.url}/#organization`,
    },
    inLanguage: "id-ID",
  };
}

/**
 * Builds the complete unified Schema Graph (@graph) linking all entities.
 */
export function buildFullGraphJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(),
      buildWebSiteJsonLd(),
      buildSoftwareApplicationJsonLd(),
      ...buildSiteNavigationElementJsonLd(),
      {
        "@type": "ItemList",
        "@id": `${BRAND.url}/#sitelinks`,
        name: "Navigasi Utama Lumbung+",
        description:
          "Struktur navigasi utama ekosistem terpadu Lumbung Plus",
        itemListElement: buildSiteNavigationElementJsonLd(),
      },
    ],
  };
}
