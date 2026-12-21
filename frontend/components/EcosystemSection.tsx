"use client";

import React from "react";

const PILLARS = [
  {
    id: "pilar-organisasi",
    number: "01",
    eyebrow: "MANAJEMEN ORGANISASI",
    title: "Organization Management",
    description:
      "Pengelolaan struktur dan sumber daya organisasi secara terintegrasi, mulai dari kelembagaan, keanggotaan, pendataan personel, hingga pembagian peran dan tanggung jawab.",
    image: "/images/org-structure.png",
    imageAlt: "Diagram struktur organisasi dan pembagian peran di Lumbung+",
    reverse: false,
  },
  {
    id: "pilar-lapangan",
    number: "02",
    eyebrow: "OPERASI LAPANGAN",
    title: "Field Operations",
    description:
      "Pengelolaan aktivitas dan kebutuhan operasional lapangan yang mencakup koordinasi tim, distribusi tugas, mobilisasi personel, pengelolaan logistik, serta pemantauan aktivitas di berbagai wilayah.",
    image: "/images/field-operations.png",
    imageAlt: "Aktivitas koordinasi personel operasional lapangan Lumbung+",
    reverse: true,
  },
  {
    id: "pilar-digital",
    number: "03",
    eyebrow: "INTEGRASI DIGITAL",
    title: "Digital Integration",
    description:
      "Integrasi teknologi dan informasi dalam satu ekosistem digital untuk mendukung pertukaran data, pemantauan kinerja, pelaporan aktivitas, serta pengambilan keputusan yang lebih terukur.",
    image: "/images/dashboard-mockup.png",
    imageAlt: "Antarmuka integrasi digital dan pemantauan kinerja Lumbung+",
    reverse: false,
  },
];

export default function EcosystemSection() {
  return (
    <section
      id="ekosistem"
      className="bg-[#F9FAFB] py-16 lg:py-24 border-t border-[#E5E7EB]/60 scroll-mt-16"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16">
        {/* Header Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end">
          <div className="lg:col-span-7">
            <h2 className="text-[32px] sm:text-[40px] lg:text-[46px] font-medium leading-[1.08] tracking-[-0.025em]">
              <span className="block text-[#34383D]">Kenali Ekosistem</span>
              <span className="block text-[#93A2B6]">Lumbung Plus</span>
            </h2>
          </div>
          <div className="lg:col-span-5 lg:pb-1">
            <p className="text-[14px] sm:text-[15px] leading-[1.6] text-[#646D78] max-w-[440px] lg:ml-auto">
              LUMBUNG+ mengintegrasikan tiga pilar utama untuk menciptakan
              pengelolaan organisasi dan operasional lapangan yang lebih
              terstruktur, terkoneksi, dan efektif.
            </p>
          </div>
        </div>

        {/* Pillars List */}
        <div className="mt-12 lg:mt-16 space-y-14 lg:space-y-20">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.id}
              id={pillar.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center scroll-mt-24"
            >
              {/* Text Column */}
              <div
                className={`lg:col-span-5 ${
                  pillar.reverse ? "lg:order-2 lg:pl-6" : "lg:order-1"
                }`}
              >
                <div className="text-[34px] sm:text-[40px] font-medium leading-none text-[#93A2B6] tracking-[-0.03em]">
                  {pillar.number}
                </div>

                <div className="mt-5 lg:mt-7">
                  <div className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#646D78]">
                    {pillar.eyebrow}
                  </div>
                  <h3 className="mt-2 text-[26px] sm:text-[32px] lg:text-[36px] font-medium leading-[1.15] tracking-[-0.02em] text-[#34383D]">
                    {pillar.title}
                  </h3>
                  <p className="mt-3.5 text-[14px] leading-[1.65] text-[#646D78] max-w-[460px]">
                    {pillar.description}
                  </p>
                </div>
              </div>

              {/* Image Column */}
              <div
                className={`lg:col-span-7 ${
                  pillar.reverse ? "lg:order-1" : "lg:order-2"
                }`}
              >
                <div className="bg-[#ECEEEF] overflow-hidden aspect-[16/10] max-h-[380px] w-full">
                  <img
                    src={pillar.image}
                    alt={pillar.imageAlt}
                    className="w-full h-full object-cover block"
                    loading="lazy"
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
