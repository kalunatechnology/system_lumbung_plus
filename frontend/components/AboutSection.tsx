"use client";

import React from "react";

const ABOUT_POINTS = [
  {
    number: "01",
    text: "LUMBUNG+ adalah ekosistem manajemen organisasi dan operasional lapangan yang dirancang untuk mengintegrasikan teknologi, sumber daya manusia, dan kebutuhan operasional dalam satu sistem terpadu.",
  },
  {
    number: "02",
    text: "Melalui pendekatan yang terstruktur dan terintegrasi, LUMBUNG+ membantu organisasi dalam mengelola struktur kelembagaan, anggota, personel lapangan, pembagian tugas, koordinasi, mobilisasi, logistik, hingga pelaporan aktivitas lintas wilayah.",
  },
  {
    number: "03",
    text: "Lebih dari sekadar platform digital, LUMBUNG+ hadir sebagai pusat pengelolaan dan penguatan sumber daya kolektif yang mendorong efektivitas kerja, konektivitas antarwilayah, serta optimalisasi potensi organisasi.",
  },
];

export default function AboutSection() {
  return (
    <section
      id="tentang-kami"
      className="relative bg-[#F7F8FA] py-12 lg:py-16 overflow-hidden scroll-mt-16"
    >
      {/* Subtle Giant Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -left-24 top-12 w-[780px] lg:w-[980px] opacity-[0.045]"
      >
        <img
          src="/images/lumbung-watermark.png"
          alt=""
          className="w-full h-auto object-contain"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16">
        {/* Top Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-end">
          <div className="lg:col-span-7">
            <h2 className="text-[28px] sm:text-[36px] lg:text-[42px] font-medium leading-[1.08] tracking-[-0.025em]">
              <span className="block text-[#34383D]">Lebih dari Sekadar</span>
              <span className="block text-[#93A2B6]">Platform Digital.</span>
            </h2>
          </div>
          <div className="lg:col-span-5 lg:pb-1">
            <p className="text-[14px] sm:text-[15px] leading-[1.55] text-[#646D78] max-w-[400px] lg:ml-auto">
              Satu sistem untuk menghimpun kekuatan organisasi dan menggerakkan
              operasional secara terukur.
            </p>
          </div>
        </div>

        {/* Content Row */}
        <div className="mt-8 lg:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Overlapping Visuals */}
          <div className="lg:col-span-6 relative">
            <div className="relative pb-2 sm:pb-4 max-w-[540px]">
              <div className="w-[72%] bg-white shadow-[0_16px_40px_rgba(52,56,61,0.08)] overflow-hidden aspect-[16/10]">
                <img
                  src="/images/dashboard-mockup.png"
                  alt="Tampilan dashboard operasional terpadu Lumbung+"
                  className="w-full h-full object-cover block"
                />
              </div>

              <div className="w-[66%] ml-auto -mt-12 sm:-mt-20 relative z-10 shadow-[0_20px_50px_rgba(52,56,61,0.14)] overflow-hidden aspect-[16/10]">
                <img
                  src="/images/field-operations.png"
                  alt="Koordinasi tim operasional lapangan Lumbung+"
                  className="w-full h-full object-cover block"
                />
              </div>
            </div>
          </div>

          {/* Right Numbered Points */}
          <div className="lg:col-span-6">
            <div className="divide-y divide-[#CBD5E1]/80 border-b border-[#CBD5E1]/80">
              {ABOUT_POINTS.map((point) => (
                <div
                  key={point.number}
                  className="py-4 first:pt-1 flex items-start gap-5 sm:gap-7"
                >
                  <span className="text-[15px] font-medium text-[#93A2B6] tabular-nums shrink-0 pt-0.5">
                    {point.number}
                  </span>
                  <p className="text-[13.5px] sm:text-[14px] leading-[1.6] text-[#4B525B]">
                    {point.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
