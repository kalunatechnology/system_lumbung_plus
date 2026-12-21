import Link from "next/link";
import HomePageClient from "@/components/HomePageClient";
import { SITE_NAVIGATION_ITEMS } from "@/lib/seo";

export default function Home() {
  return (
    <>
      {/* Accessible Semantic Sitelinks Navigation (Crawlable by Googlebot without altering visual UI) */}
      <section aria-labelledby="lumbungplus-brand-overview" className="sr-only">
        <div>
          <h2 id="lumbungplus-brand-overview">
            Lumbung+ (Lumbung Plus) — Ekosistem Manajemen Organisasi dan Operasional Lapangan
          </h2>
          <p>
            LUMBUNG+ adalah ekosistem terpadu untuk mengelola organisasi, menghubungkan
            sumber daya, dan mengoptimalkan operasional lapangan lintas wilayah di Indonesia.
          </p>
          <nav aria-label="Jelajahi Sitelinks Lumbung+">
            {SITE_NAVIGATION_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                itemProp="url"
                itemScope
                itemType="https://schema.org/SiteNavigationElement"
              >
                <span itemProp="name">{item.name}</span>
                <p itemProp="description">{item.description}</p>
              </Link>
            ))}
          </nav>
        </div>
      </section>

      <HomePageClient initialSection="beranda" />
    </>
  );
}
