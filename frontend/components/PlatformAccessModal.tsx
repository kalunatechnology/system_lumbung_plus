"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { BRAND } from "@/lib/seo/brand";
import LumbungLogo from "@/components/LumbungLogo";

interface PlatformAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PlatformAccessModal({
  isOpen,
  onClose,
}: PlatformAccessModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="platform-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[460px] bg-[#34383D] text-[#E6E8EB] border border-white/15 p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <LumbungLogo variant="dark" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="text-[#A0A8B0] hover:text-white p-1.5 cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="w-4 h-4">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </button>
        </div>

        <h3
          id="platform-modal-title"
          className="mt-7 text-[24px] font-semibold tracking-tight text-white"
        >
          Akses Ekosistem Lumbung+
        </h3>
        <p className="mt-2.5 text-[14px] leading-[1.6] text-[#B8C0C8]">
          Hubungi tim kami untuk aktivasi akun organisasi, onboarding kader,
          atau integrasi operasional lintas wilayah.
        </p>

        <div className="mt-7 space-y-3">
          <Link
            href="/login"
            onClick={onClose}
            className="w-full flex items-center justify-between bg-[#E6E8EB] text-[#34383D] px-5 py-3.5 text-[14px] font-medium hover:bg-white transition-colors"
          >
            <span>Masuk ke Dasbor Platform</span>
            <span aria-hidden="true">→</span>
          </Link>

          <a
            href={`mailto:${BRAND.email}?subject=Permintaan%20Akses%20Platform%20Lumbung%2B`}
            className="w-full flex items-center justify-between border border-white/25 text-[#E6E8EB] px-5 py-3.5 text-[14px] font-medium hover:bg-white/10 transition-colors"
          >
            <span>Hubungi via Email ({BRAND.email})</span>
            <span aria-hidden="true">↗</span>
          </a>

          <a
            href={`https://wa.me/6282322308719?text=${encodeURIComponent(
              "Halo Tim Lumbung+, saya ingin informasi akses platform ekosistem Lumbung Plus."
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-between border border-white/25 text-[#E6E8EB] px-5 py-3.5 text-[14px] font-medium hover:bg-white/10 transition-colors"
          >
            <span>WhatsApp ({BRAND.displayPhone})</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
    </div>
  );
}
