import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";
import { BRAND, SITE_URL } from "@/lib/seo/brand";
import { buildFullGraphJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/seo/JsonLd";

const instrumentSans = localFont({
  src: "./fonts/InstrumentSans-Variable.ttf",
  variable: "--font-instrument-sans",
  display: "swap",
  weight: "400 700",
});

export const viewport: Viewport = {
  themeColor: "#34383D",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Lumbung+ | Himpun Daya. Dongkrak Suara.",
    template: "%s | Lumbung+",
  },
  description:
    "LUMBUNG+ adalah ekosistem terpadu untuk mengelola organisasi, menghubungkan sumber daya, dan mengoptimalkan operasional lapangan secara terstruktur dan terukur.",
  keywords: [
    "Lumbung+",
    "Lumbung Plus",
    "LumbungPlus",
    "sistem manajemen organisasi",
    "platform operasional lapangan",
    "ekosistem digital organisasi",
    "manajemen kader dan wilayah",
    "koordinasi tim lapangan",
    "organization management Indonesia",
    "field operations platform",
    "digital integration ecosystem",
    "pelaporan aktivitas lintas wilayah",
  ],
  authors: [{ name: BRAND.name, url: SITE_URL }],
  creator: BRAND.name,
  publisher: BRAND.name,
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
  },
  alternates: {
    canonical: "/",
  },
  appleWebApp: {
    capable: true,
    title: "Lumbung+",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
    address: false,
    email: false,
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "id_ID",
    alternateLocale: ["en_US"],
    url: SITE_URL,
    siteName: BRAND.name,
    title: "Lumbung+ | Himpun Daya. Dongkrak Suara.",
    description:
      "Ekosistem terpadu untuk mengelola organisasi, menghubungkan sumber daya, dan mengoptimalkan operasional lapangan.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        type: "image/png",
        alt: "Lumbung+ | Ekosistem Manajemen Organisasi dan Operasional Lapangan",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lumbung+ | Himpun Daya. Dongkrak Suara.",
    description:
      "Ekosistem terpadu untuk mengelola organisasi, menghubungkan sumber daya, dan mengoptimalkan operasional lapangan.",
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/icon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/favicon-48x48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png?v=2", sizes: "96x96", type: "image/png" },
      { url: "/icon-192x192.png?v=2", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/favicon.ico?v=2",
    apple: [
      { url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const structuredData = buildFullGraphJsonLd();

  return (
    <html lang="id" className={`${instrumentSans.variable} scroll-smooth`}>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <JsonLd id="lumbungplus-schema-graph" data={structuredData} />
      </head>
      <body className="min-h-screen bg-[#F7F8FA] text-[#34383D] antialiased selection:bg-[#34383D] selection:text-white font-sans">
        {children}
      </body>
    </html>
  );
}
