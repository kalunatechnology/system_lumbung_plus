"use client";

import React, { useState } from "react";
import Navbar from "@/components/Navbar";
import CtaBanner from "@/components/CtaBanner";
import Footer from "@/components/Footer";
import PlatformAccessModal from "@/components/PlatformAccessModal";

const FEATURE_BLOCKS = [
  {
    number: "01",
    title: "Visibilitas Menyeluruh dari Tingkat Nasional hingga Kecamatan.",
    description:
      "Pantau kesehatan operasional organisasi Anda dalam satu layar berpresisi tinggi. Dasbor Umum menyajikan metrik vital secara real-time—mulai dari pertumbuhan pendataan populasi, tingkat kehadiran personel lapangan, hingga rasio penyerapan anggaran harian—tanpa perlu menunggu laporan manual berjenjang.",
    image: "/images/fitur/fitur-2.png",
    imageAlt: "Dasbor Umum Lumbung+ menampilkan metrik operasional real-time",
    dark: false,
    reverse: false,
  },
  {
    number: "02",
    title: "Ukur Kinerja Lapangan Berdasarkan Capaian Nyata.",
    description:
      "Kelola ribuan anggota, koordinator wilayah, dan petugas lapangan dalam hierarki organisasi yang jelas. LUMBUNG+ memetakan pembagian tugas secara presisi sehingga setiap individu memahami target operasionalnya dan pimpinan dapat mengevaluasi produktivitas berbasis data objektif.",
    image: "/images/fitur/fitur-3.png",
    imageAlt: "Modul Manajemen Tim untuk evaluasi kinerja petugas lapangan",
    dark: true,
    reverse: true,
  },
  {
    number: "03",
    title: "Pastikan Logistik Tiba Tepat Waktu di Titik yang Tepat.",
    description:
      "Hindari penumpukan atribut di satu titik atau kekosongan logistik di area prioritas. Modul Perencanaan Sumber Daya membantu tim operasional menghitung kebutuhan material kampanye, mengatur jadwal pengiriman, serta melacak status distribusi dari gudang pusat hingga posko wilayah.",
    image: "/images/fitur/fitur-4.png",
    imageAlt: "Modul Perencanaan Sumber Daya dan distribusi logistik",
    dark: false,
    reverse: false,
  },
  {
    number: "04",
    title: "Basis Data Terverifikasi untuk Keputusan Berbasis Bukti.",
    description:
      "Ubah hasil pendataan lapangan yang tersebar menjadi aset informasi organisasi yang terstruktur dan aman. Database Bank menyimpan profil penduduk terdampak, kategori kebutuhan, serta riwayat interaksi lapangan dengan standar keamanan data tinggi dan sistem validasi berlapis.",
    image: "/images/fitur/fitur-5.png",
    imageAlt: "Database Bank terpusat untuk pendataan dan verifikasi lapangan",
    dark: true,
    reverse: true,
  },
  {
    number: "05",
    title: "Perencanaan dan Pengawasan Dana Masif Tanpa Rumit.",
    description:
      "Dirancang khusus untuk kebutuhan operasi berskala besar yang menuntut kecepatan sekaligus ketertiban administrasi. LUMBUNG+ menyederhanakan pencatatan keuangan kompleks menjadi alur alokasi dan realisasi yang transparan, sehingga setiap rupiah yang dikeluarkan dapat dipertanggungjawabkan per pos kegiatan.",
    image: "/images/fitur/fitur-6.png",
    imageAlt: "Peta dan logistik lapangan untuk pengawasan operasional wilayah",
    dark: false,
    reverse: false,
  },
  {
    number: "06",
    title: "Laporan yang Jelas. Keputusan yang Akurat.",
    description:
      "Semua laporan disusun otomatis dari data operasional terbaru dan siap untuk kebutuhan audit internal. Ekspor ringkasan capaian operasi, rincian realisasi anggaran, serta rekapitulasi data wilayah dalam format siap pakai secara instan.",
    image: "/images/fitur/fitur-7.png",
    imageAlt: "Pusat Laporan dan Audit untuk ekspor laporan operasional",
    dark: true,
    reverse: true,
  },
];

export default function FiturPageClient() {
  const [platformModalOpen, setPlatformModalOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeSection="fitur"
        theme="light"
        onOpenPlatform={() => setPlatformModalOpen(true)}
      />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-[#F8FAFC] text-[#09090B] pt-24 pb-16 lg:pt-32 lg:pb-24 overflow-hidden">
          <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Copy */}
              <div className="lg:col-span-5">
                <h1 className="text-[40px] sm:text-[54px] lg:text-[64px] font-bold leading-[1.04] tracking-[-0.03em]">
                  <span className="block text-[#09090B]">Kampanye</span>
                  <span className="block text-[#93A2B6] mt-1">
                    Berbasis Data
                  </span>
                </h1>

                <p className="mt-5 max-w-[420px] text-[15px] sm:text-[16px] leading-[1.6] text-[#4B525B]">
                  Ekosistem terpadu untuk mengelola organisasi, menghubungkan
                  sumber daya, dan mengoptimalkan operasional lapangan.
                </p>
              </div>

              {/* Right Overlapping Dashboard Mockups */}
              <div className="lg:col-span-7 relative">
                <div className="relative pb-10 sm:pb-14">
                  <div className="w-[84%] bg-white border border-[#E2E8F0] shadow-[0_24px_60px_rgba(52,56,61,0.12)] overflow-hidden">
                    <img
                      src="/images/fitur/fitur-0.png"
                      alt="Dasbor Umum Lumbung+"
                      className="w-full h-auto block"
                    />
                  </div>
                  <div className="w-[68%] ml-auto -mt-16 sm:-mt-28 relative z-10 bg-white border border-[#E2E8F0] shadow-[0_28px_70px_rgba(52,56,61,0.18)] overflow-hidden">
                    <img
                      src="/images/fitur/fitur-1.png"
                      alt="Manajemen Tim Lapangan Lumbung+"
                      className="w-full h-auto block"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Alternating Feature Showcase Sections */}
        {FEATURE_BLOCKS.map((item) => (
          <section
            key={item.number}
            className={`py-16 lg:py-24 ${
              item.dark
                ? "bg-gradient-to-b from-[#2A2D32] to-[#0E1012] text-[#E6E8EB]"
                : "bg-white text-[#09090B] border-t border-[#E5E7EB]/70"
            }`}
          >
            <div className="mx-auto max-w-[1440px] px-6 sm:px-10 lg:px-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
                {/* Text Column */}
                <div
                  className={`lg:col-span-5 ${
                    item.reverse ? "lg:order-2" : "lg:order-1"
                  }`}
                >
                  <div
                    className={`text-[44px] sm:text-[54px] font-medium leading-none tracking-[-0.03em] ${
                      item.dark ? "text-[#E6E8EB]" : "text-[#93A2B6]"
                    }`}
                  >
                    {item.number}
                  </div>

                  <h2
                    className={`mt-5 text-[28px] sm:text-[34px] lg:text-[38px] font-semibold leading-[1.15] tracking-[-0.02em] ${
                      item.dark ? "text-white" : "text-[#09090B]"
                    }`}
                  >
                    {item.title}
                  </h2>

                  <p
                    className={`mt-4 text-[14px] sm:text-[15px] leading-[1.7] ${
                      item.dark ? "text-[#B8C0C8]" : "text-[#4B525B]"
                    }`}
                  >
                    {item.description}
                  </p>
                </div>

                {/* Screenshot Column */}
                <div
                  className={`lg:col-span-7 ${
                    item.reverse ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <div
                    className={`overflow-hidden border ${
                      item.dark
                        ? "border-white/15 shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
                        : "border-[#E2E8F0] shadow-[0_24px_60px_rgba(52,56,61,0.12)]"
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      className="w-full h-auto block"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        ))}

        <CtaBanner
          variant="light"
          onOpenPlatform={() => setPlatformModalOpen(true)}
        />
      </main>

      <Footer />

      <PlatformAccessModal
        isOpen={platformModalOpen}
        onClose={() => setPlatformModalOpen(false)}
      />
    </div>
  );
}
