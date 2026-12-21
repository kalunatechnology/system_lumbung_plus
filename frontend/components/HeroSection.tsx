"use client";

import React from "react";

interface HeroSectionProps {
  onNavigateSection: (sectionId: string) => void;
  onOpenPlatform: () => void;
}

export default function HeroSection({
  onNavigateSection,
  onOpenPlatform,
}: HeroSectionProps) {
  return (
    <section
      id="beranda"
      className="relative bg-[#34383D] text-[#E6E8EB] pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Content */}
          <div className="lg:col-span-7 z-10">
            <h1 className="text-[40px] sm:text-[54px] lg:text-[66px] xl:text-[74px] font-bold leading-[1.05] tracking-[-0.03em]">
              <span className="block text-[#E6E8EB]">Himpun Daya.</span>
              <span className="block text-outline-light mt-1 whitespace-nowrap">
                Dongkrak Suara.
              </span>
            </h1>

            <p className="mt-5 max-w-[480px] text-[15px] sm:text-[17px] leading-[1.6] text-[#B8C0C8] font-normal">
              Ekosistem terpadu untuk mengelola organisasi, menghubungkan
              sumber daya, dan mengoptimalkan operasional lapangan.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={onOpenPlatform}
                className="inline-flex items-center gap-2.5 bg-[#E6E8EB] text-[#34383D] px-7 py-3.5 text-[14px] font-medium hover:bg-white transition-colors cursor-pointer"
              >
                <span>Masuk Platform</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-3.5 h-3.5">
                  <path d="M3 8h10M9 4l4 4-4 4" />
                </svg>
              </button>

              <a
                href="#ekosistem"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateSection("ekosistem");
                }}
                className="inline-flex items-center gap-2 text-[14px] font-normal text-[#E6E8EB] hover:text-white transition-colors py-2"
              >
                <span>Kenali Ekosistem</span>
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-3.5 h-3.5">
                  <path d="M3 8h10M9 4l4 4-4 4" />
                </svg>
              </a>
            </div>
          </div>

          {/* Right Constellation & Stat Network */}
          <div className="lg:col-span-5 relative flex items-center justify-center">
            <div className="relative w-full max-w-[440px] aspect-square">
              {/* Subtle Breathing Radial Glow */}
              <div
                aria-hidden="true"
                className="motion-safe-animate absolute inset-8 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.14)_0%,rgba(52,56,61,0)_70%)] pointer-events-none"
                style={{ animation: "glowBreathe 6s ease-in-out infinite" }}
              />

              {/* Geometric Network SVG */}
              <svg
                viewBox="0 0 500 500"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="w-full h-full"
              >
                <defs>
                  <filter id="nodeGlow" x="-100%" y="-100%" width="300%" height="300%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Base Concentric Circles */}
                <circle
                  cx="250"
                  cy="255"
                  r="195"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1"
                />
                <circle
                  cx="250"
                  cy="255"
                  r="98"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                />

                {/* Seamless Rotating Orbit Accents */}
                <circle
                  cx="250"
                  cy="255"
                  r="195"
                  stroke="rgba(255,255,255,0.34)"
                  strokeWidth="1"
                  strokeDasharray="6 14"
                  className="motion-safe-animate"
                  style={{
                    transformOrigin: "250px 255px",
                    animation: "orbitSlow 48s linear infinite",
                  }}
                />
                <circle
                  cx="250"
                  cy="255"
                  r="98"
                  stroke="rgba(255,255,255,0.3)"
                  strokeWidth="1"
                  strokeDasharray="4 10"
                  className="motion-safe-animate"
                  style={{
                    transformOrigin: "250px 255px",
                    animation: "orbitSlowReverse 32s linear infinite",
                  }}
                />

                {/* Static Network Base Lines */}
                <g stroke="rgba(255,255,255,0.22)" strokeWidth="1">
                  <line x1="205" y1="125" x2="310" y2="70" />
                  <line x1="310" y1="70" x2="358" y2="175" />
                  <line x1="205" y1="125" x2="358" y2="175" />
                  <line x1="358" y1="175" x2="443" y2="242" />
                  <line x1="310" y1="70" x2="443" y2="242" />
                  <line x1="205" y1="125" x2="158" y2="274" />
                  <line x1="205" y1="125" x2="255" y2="314" />
                  <line x1="358" y1="175" x2="255" y2="314" />
                  <line x1="158" y1="274" x2="255" y2="314" />
                  <line x1="158" y1="274" x2="72" y2="338" />
                  <line x1="158" y1="274" x2="132" y2="424" />
                  <line x1="255" y1="314" x2="132" y2="424" />
                  <line x1="255" y1="314" x2="375" y2="405" />
                  <line x1="443" y1="242" x2="375" y2="405" />
                  <line x1="132" y1="424" x2="375" y2="405" />
                </g>

                {/* Animated Data Flow Lines */}
                <g
                  stroke="rgba(230,232,235,0.5)"
                  strokeWidth="1"
                  strokeDasharray="4 28"
                  className="motion-safe-animate"
                  style={{ animation: "lineFlow 3.2s linear infinite" }}
                >
                  <line x1="205" y1="125" x2="358" y2="175" />
                  <line x1="205" y1="125" x2="158" y2="274" />
                  <line x1="158" y1="274" x2="255" y2="314" />
                  <line x1="255" y1="314" x2="375" y2="405" />
                  <line x1="358" y1="175" x2="443" y2="242" />
                  <line x1="158" y1="274" x2="132" y2="424" />
                </g>

                {/* Expanding Ripple Rings on Nodes */}
                {[
                  { cx: 205, cy: 125, r: 3.5, delay: "0s" },
                  { cx: 358, cy: 175, r: 2.5, delay: "0.7s" },
                  { cx: 443, cy: 242, r: 2.5, delay: "1.4s" },
                  { cx: 158, cy: 274, r: 3, delay: "2.1s" },
                  { cx: 255, cy: 314, r: 3, delay: "1.1s" },
                  { cx: 132, cy: 424, r: 3.5, delay: "2.6s" },
                ].map((node) => (
                  <g key={`${node.cx}-${node.cy}`}>
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r={node.r}
                      fill="none"
                      stroke="rgba(255,255,255,0.65)"
                      strokeWidth="1"
                      className="motion-safe-animate"
                      style={{
                        transformOrigin: `${node.cx}px ${node.cy}px`,
                        animation: `nodeRipple 3.6s ease-out infinite`,
                        animationDelay: node.delay,
                      }}
                    />
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r={node.r}
                      fill="#FFFFFF"
                      filter="url(#nodeGlow)"
                      className="motion-safe-animate"
                      style={{
                        transformOrigin: `${node.cx}px ${node.cy}px`,
                        animation: `nodeCorePulse 3.6s ease-in-out infinite`,
                        animationDelay: node.delay,
                      }}
                    />
                  </g>
                ))}
              </svg>

              {/* Stat Card 1: 1.451 Kader */}
              <div
                className="motion-safe-animate absolute top-[2%] right-[12%] border border-white/30 bg-[#34383D]/75 backdrop-blur-[3px] px-4 py-2.5 min-w-[92px] transition-colors duration-300 hover:border-white/60 hover:bg-[#34383D]/90"
                style={{ animation: "floatCard 6s ease-in-out infinite", animationDelay: "0s" }}
              >
                <div className="text-[22px] sm:text-[26px] font-medium leading-tight text-[#E6E8EB] tracking-tight">
                  1.451
                </div>
                <div className="text-[12px] text-[#B8C0C8] mt-0.5">Kader</div>
              </div>

              {/* Stat Card 2: 20+ Wilayah */}
              <div
                className="motion-safe-animate absolute bottom-[20%] left-[2%] border border-white/30 bg-[#34383D]/75 backdrop-blur-[3px] px-4 py-2.5 min-w-[90px] transition-colors duration-300 hover:border-white/60 hover:bg-[#34383D]/90"
                style={{ animation: "floatCard 6.5s ease-in-out infinite", animationDelay: "1.5s" }}
              >
                <div className="text-[22px] sm:text-[26px] font-medium leading-tight text-[#E6E8EB] tracking-tight">
                  20+
                </div>
                <div className="text-[12px] text-[#B8C0C8] mt-0.5">Wilayah</div>
              </div>

              {/* Stat Card 3: 489k Database */}
              <div
                className="motion-safe-animate absolute bottom-[2%] right-[4%] border border-white/30 bg-[#34383D]/75 backdrop-blur-[3px] px-5 py-3 min-w-[120px] transition-colors duration-300 hover:border-white/60 hover:bg-[#34383D]/90"
                style={{ animation: "floatCard 7s ease-in-out infinite", animationDelay: "3s" }}
              >
                <div className="text-[28px] sm:text-[34px] font-medium leading-tight text-[#E6E8EB] tracking-tight">
                  489k
                </div>
                <div className="text-[13px] text-[#B8C0C8] mt-0.5">Database</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
