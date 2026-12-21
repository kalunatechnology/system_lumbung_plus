"use client";

import React from "react";
import Link from "next/link";
import LumbungLogo from "@/components/LumbungLogo";
import { BRAND } from "@/lib/seo/brand";

interface FooterProps {
  onNavigateSection?: (sectionId: string) => void;
}

const FOOTER_LINKS = [
  { label: "Beranda", href: "/" },
  { label: "Tentang Kami", href: "/tentang-kami" },
  { label: "Ekosistem", href: "/ekosistem" },
  { label: "Fitur", href: "/fitur" },
  { label: "Kontak", href: "/kontak" },
];

export default function Footer({}: FooterProps) {
  return (
    <footer
      id="kontak"
      className="bg-white text-[#34383D] py-16 lg:py-20 border-t border-[#E5E7EB]"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 lg:gap-8 items-start">
          {/* Left Brand */}
          <div className="md:col-span-6 lg:col-span-7">
            <Link
              href="/"
              aria-label="Lumbung+ Beranda"
              className="inline-block"
            >
              <LumbungLogo variant="light" />
            </Link>
            <p className="mt-5 max-w-[340px] text-[14px] leading-[1.65] text-[#646D78]">
              Ekosistem terpadu untuk pengelolaan organisasi dan operasional
              lapangan.
            </p>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-3 lg:col-span-2">
            <h3 className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#93A2B6]">
              NAVIGASI
            </h3>
            <ul className="mt-4 space-y-3">
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-[14px] text-[#4B525B] hover:text-[#34383D] transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div className="md:col-span-3 lg:col-span-3">
            <h3 className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#93A2B6]">
              KONTAK
            </h3>
            <ul className="mt-4 space-y-3 text-[14px] text-[#4B525B]">
              <li>
                <a
                  href={`tel:${BRAND.phone}`}
                  className="hover:text-[#34383D] transition-colors"
                >
                  {BRAND.displayPhone}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${BRAND.email}`}
                  className="hover:text-[#34383D] transition-colors"
                >
                  {BRAND.email}
                </a>
              </li>
              <li className="leading-[1.6] text-[#646D78]">
                {BRAND.address.formattedAddress}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
