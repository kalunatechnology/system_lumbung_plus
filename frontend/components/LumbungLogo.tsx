import React from "react";

interface LumbungLogoProps {
  variant?: "dark" | "light";
  className?: string;
}

export default function LumbungLogo({
  variant = "dark",
  className = "",
}: LumbungLogoProps) {
  const isDarkBg = variant === "dark";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-[26px] h-[26px] shrink-0"
      >
        {/* House / Lumbung outline */}
        <path
          d="M5 17.5L20 5L35 17.5V24.5H29.5V19.8L20 11.8L10.5 19.8V28.5H19V34H5V17.5Z"
          fill={isDarkBg ? "#E6E8EB" : "#64748B"}
        />
        {/* Plus symbol */}
        <path
          d="M27.5 23.5H31.5V28H36V32H31.5V36.5H27.5V32H23V28H27.5V23.5Z"
          fill={isDarkBg ? "#FFFFFF" : "#34383D"}
        />
      </svg>
      <span
        className={`text-[19px] font-bold tracking-[-0.03em] leading-none ${
          isDarkBg ? "text-[#E6E8EB]" : "text-[#525B66]"
        }`}
      >
        Lumbung
        <sup
          className={`text-[12px] font-bold ml-0.5 ${
            isDarkBg ? "text-[#E6E8EB]" : "text-[#34383D]"
          }`}
        >
          +
        </sup>
      </span>
    </span>
  );
}
