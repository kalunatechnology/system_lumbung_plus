"use client";

import React, { useState, useEffect, useCallback } from "react";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import AboutSection from "@/components/AboutSection";
import EcosystemSection from "@/components/EcosystemSection";
import CtaBanner from "@/components/CtaBanner";
import Footer from "@/components/Footer";
import PlatformAccessModal from "@/components/PlatformAccessModal";

interface HomePageClientProps {
  initialSection?: string;
}

const SECTION_NAV_MAP: Record<string, string> = {
  beranda: "beranda",
  "tentang-kami": "tentang-kami",
  ekosistem: "ekosistem",
  "pilar-organisasi": "ekosistem",
  "pilar-lapangan": "ekosistem",
  "pilar-digital": "ekosistem",
  kontak: "kontak",
};

export default function HomePageClient({
  initialSection = "beranda",
}: HomePageClientProps) {
  const [activeSection, setActiveSection] = useState<string>(
    SECTION_NAV_MAP[initialSection] || "beranda"
  );
  const [platformModalOpen, setPlatformModalOpen] = useState(false);

  const scrollToSection = useCallback((sectionId: string) => {
    setActiveSection(SECTION_NAV_MAP[sectionId] || "beranda");
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  useEffect(() => {
    if (initialSection && initialSection !== "beranda") {
      const timer = setTimeout(() => {
        scrollToSection(initialSection);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [initialSection, scrollToSection]);

  useEffect(() => {
    const trackedIds = ["beranda", "tentang-kami", "ekosistem", "kontak"];
    const handleScroll = () => {
      const scrollY = window.scrollY + 180;
      let current = "beranda";
      for (const id of trackedIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeSection={activeSection}
        onNavigateSection={scrollToSection}
        onOpenPlatform={() => setPlatformModalOpen(true)}
      />

      <main className="flex-1">
        <HeroSection
          onNavigateSection={scrollToSection}
          onOpenPlatform={() => setPlatformModalOpen(true)}
        />
        <AboutSection />
        <EcosystemSection />
        <CtaBanner onOpenPlatform={() => setPlatformModalOpen(true)} />
      </main>

      <Footer onNavigateSection={scrollToSection} />

      <PlatformAccessModal
        isOpen={platformModalOpen}
        onClose={() => setPlatformModalOpen(false)}
      />
    </div>
  );
}
