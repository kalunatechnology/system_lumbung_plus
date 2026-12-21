"use client";

import React from "react";

interface CtaBannerProps {
  onOpenPlatform: () => void;
  variant?: "dark" | "light";
}

export default function CtaBanner({
  onOpenPlatform,
  variant = "dark",
}: CtaBannerProps) {
  const isLight = variant === "light";

  return (
    <section
      className={`relative py-20 lg:py-28 overflow-hidden ${
        isLight
          ? "bg-[#F8FAFC] text-[#111827] border-t border-[#E5E7EB]"
          : "bg-[#34383D] text-[#E6E8EB]"
      }`}
    >
      {/* Concentric Circle Accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className={`w-[420px] h-[420px] sm:w-[560px] sm:h-[560px] rounded-full border ${
            isLight ? "border-[#CBD5E1]/50" : "border-white/15"
          }`}
        />
        <div
          className={`absolute w-[680px] h-[680px] sm:w-[920px] sm:h-[920px] rounded-full border ${
            isLight ? "border-[#CBD5E1]/35" : "border-white/10"
          }`}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16 text-center">
        <h2 className="text-[36px] sm:text-[52px] lg:text-[64px] font-bold leading-[1.06] tracking-[-0.03em]">
          <span
            className={`block ${
              isLight ? "text-[#09090B]" : "text-outline-light"
            }`}
          >
            Perkuat Gerakan.
          </span>
          <span
            className={`block mt-1 ${
              isLight ? "text-[#93A2B6]" : "text-[#E6E8EB]"
            }`}
          >
            Satukan Potensi.
          </span>
        </h2>

        <p
          className={`mt-5 max-w-[520px] mx-auto text-[14px] sm:text-[16px] leading-[1.6] ${
            isLight ? "text-[#93A2B6]" : "text-[#B8C0C8]"
          }`}
        >
          Bangun pengelolaan organisasi dan operasional lapangan yang lebih
          terstruktur, terintegrasi, dan efektif bersama LUMBUNG+.
        </p>

        <div className="mt-9">
          <button
            type="button"
            onClick={onOpenPlatform}
            className={`inline-flex items-center gap-2.5 px-7 py-3.5 text-[14px] font-medium transition-colors cursor-pointer ${
              isLight
                ? "bg-[#93A2B6] text-white hover:bg-[#7D8EA4]"
                : "bg-[#E6E8EB] text-[#34383D] hover:bg-white"
            }`}
          >
            <span>Masuk Platform</span>
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-3.5 h-3.5">
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}
