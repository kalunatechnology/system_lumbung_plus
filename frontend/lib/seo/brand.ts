// Primary Canonical Base URL: https://www.lumbungplus.com (or custom production domain)
const rawEnvDomain = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.PUBLIC_ORIGIN_DOMAIN ||
  ""
)
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "");

// Ensure vercel.app is never used as the canonical production domain
const canonicalDomain =
  !rawEnvDomain || rawEnvDomain.includes("vercel.app")
    ? "www.lumbungplus.com"
    : rawEnvDomain;

export const SITE_URL = `https://${canonicalDomain}`;

/**
 * Entity Brand Identity for Lumbung+ (Lumbung Plus).
 * Follows schema.org standards for organization management & field operations platform.
 */
export const BRAND = {
  name: "Lumbung+",
  legalName: "Lumbung Plus",
  tagline: "Himpun Daya. Dongkrak Suara.",
  description:
    "Ekosistem terpadu untuk mengelola organisasi, menghubungkan sumber daya, dan mengoptimalkan operasional lapangan.",
  url: SITE_URL,
  alternateNames: [
    "Lumbung+",
    "Lumbung Plus",
    "LumbungPlus",
    "LUMBUNG+",
    "lumbungplus.com",
    "www.lumbungplus.com",
  ],
  phone: "+62-823-2230-8719",
  displayPhone: "+62 823-2230-8719",
  email: "corporate@lumbungplus.com",
  foundingDate: "2024",
  areaServed: ["ID"],
  address: {
    streetAddress: "Menara Rajawali 26th Floor, Mega Kuningan",
    addressLocality: "Jakarta",
    addressRegion: "DKI Jakarta",
    postalCode: "12950",
    addressCountry: "ID",
    formattedAddress:
      "Menara Rajawali 26th Floor, Mega Kuningan, Jakarta, Indonesia 12950",
  },
  geo: {
    latitude: -6.22818,
    longitude: 106.8272,
  },
  hasMap:
    "https://www.google.com/maps/place/Menara+Rajawali/@-6.22818,106.8272,17z",
  logo: `${SITE_URL}/icon-512x512.png`,
  favicon: `${SITE_URL}/icon.svg`,
  heroImage: `${SITE_URL}/og-image.png`,
  platformUrl: "https://app.lumbungplus.com",
  knowsAbout: [
    "Manajemen Organisasi & Kelembagaan",
    "Operasional Lapangan & Mobilisasi Personel",
    "Integrasi Digital & Pelaporan Aktivitas",
    "Koordinasi Tim & Distribusi Tugas",
    "Pengelolaan Logistik Lintas Wilayah",
    "Pendataan Kader & Database Anggota",
    "Pemantauan Kinerja Organisasi",
    "Sistem Informasi Manajemen Sumber Daya Kolektif",
  ],
} as const;

export type BrandIdentity = typeof BRAND;
