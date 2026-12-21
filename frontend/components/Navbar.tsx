"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import LumbungLogo from "@/components/LumbungLogo";

interface NavbarProps {
  activeSection?: string;
  onNavigateSection?: (sectionId: string) => void;
  onOpenPlatform: () => void;
  theme?: "dark" | "light";
}

const NAV_LINKS = [
  { label: "Beranda", sectionId: "beranda", href: "/" },
  { label: "Tentang Kami", sectionId: "tentang-kami", href: "/tentang-kami" },
  { label: "Ekosistem", sectionId: "ekosistem", href: "/ekosistem" },
  { label: "Fitur", sectionId: "fitur", href: "/fitur" },
  { label: "Kontak", sectionId: "kontak", href: "/kontak" },
];

export default function Navbar({
  activeSection = "beranda",
  onOpenPlatform,
  theme = "dark",
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isLight = theme === "light";

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        isLight
          ? scrolled
            ? "bg-white/95 backdrop-blur-md border-b border-[#E5E7EB] shadow-sm"
            : "bg-white/90 backdrop-blur-sm border-b border-[#E5E7EB]/60"
          : scrolled
          ? "bg-[#34383D]/95 backdrop-blur-md border-b border-white/10 shadow-sm"
          : "bg-[#34383D]"
      }`}
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16 h-16 lg:h-[76px] flex items-center justify-between">
        {/* Brand */}
        <Link
          href="/"
          aria-label="Lumbung+ Beranda"
          className="focus:outline-none"
        >
          <LumbungLogo variant={isLight ? "light" : "dark"} />
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Navigasi Utama"
          itemScope
          itemType="https://schema.org/SiteNavigationElement"
          className="hidden md:flex items-center gap-8 lg:gap-12"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.sectionId;
            return (
              <Link
                key={link.href}
                href={link.href}
                itemProp="url"
                className={`relative py-2 text-[14px] font-normal tracking-wide transition-colors ${
                  isLight
                    ? isActive
                      ? "text-[#111827] font-medium"
                      : "text-[#646D78] hover:text-[#111827]"
                    : isActive
                    ? "text-[#E6E8EB]"
                    : "text-[#A0A8B0] hover:text-[#E6E8EB]"
                }`}
              >
                <span itemProp="name">{link.label}</span>
                {isActive && (
                  <span
                    className={`absolute left-0 right-0 -bottom-1 h-[1.5px] ${
                      isLight ? "bg-[#111827]" : "bg-[#E6E8EB]"
                    }`}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right CTA */}
        <div className="hidden md:flex items-center">
          <button
            type="button"
            onClick={onOpenPlatform}
            className={`inline-flex items-center gap-1.5 text-[14px] font-normal transition-colors cursor-pointer ${
              isLight
                ? "text-[#111827] hover:text-[#34383D]"
                : "text-[#E6E8EB] hover:text-white"
            }`}
          >
            <span>Masuk Platform</span>
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-3.5 h-3.5">
              <path d="M4.5 11.5L11.5 4.5M11.5 4.5H6M11.5 4.5V10" />
            </svg>
          </button>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
          aria-expanded={mobileOpen}
          className={`md:hidden p-2 focus:outline-none ${
            isLight
              ? "text-[#111827] hover:text-[#34383D]"
              : "text-[#E6E8EB] hover:text-white"
          }`}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="w-5 h-5"
          >
            {mobileOpen ? (
              <path d="M6 6l12 12M6 18L18 6" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden bg-[#2E3237] border-t border-white/10 px-6 py-6 space-y-4">
          <nav aria-label="Navigasi Mobile" className="flex flex-col space-y-3">
            {NAV_LINKS.map((link) => {
              const isActive = activeSection === link.sectionId;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`text-[15px] py-1.5 ${
                    isActive ? "text-white font-medium" : "text-[#A0A8B0]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenPlatform();
              }}
              className="w-full py-3 px-5 bg-[#E6E8EB] text-[#34383D] text-[14px] font-medium flex items-center justify-center gap-2"
            >
              <span>Masuk Platform</span>
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-3.5 h-3.5">
                <path d="M4.5 11.5L11.5 4.5M11.5 4.5H6M11.5 4.5V10" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
