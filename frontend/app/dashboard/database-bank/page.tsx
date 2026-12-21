"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Avatar, Badge, Card, Eyebrow } from "@/components/dashboard/ui";

type ResidentRecord = {
  id: string;
  payload: {
    nik?: string;
    name?: string;
    domicile?: string;
    province?: string;
    category?: string;
    need?: string;
    officer?: string;
    status?: string;
  };
};

function initialsFrom(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function DatabaseBankPage() {
  const [records, setRecords] = useState<ResidentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [province, setProvince] = useState("Semua");
  const [category, setCategory] = useState("Semua");

  const [showForm, setShowForm] = useState(false);
  const [nik, setNik] = useState("");
  const [name, setName] = useState("");
  const [domicile, setDomicile] = useState("");
  const [provInput, setProvInput] = useState("Jawa Barat");
  const [catInput, setCatInput] = useState("Prioritas Tinggi");
  const [need, setNeed] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/backend/data?category=RESIDENT");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setRecords(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !nik.trim() || !domicile.trim()) {
      setError("NIK, nama lengkap, dan domisili wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/backend/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "RESIDENT",
          payload: {
            nik: nik.trim(),
            name: name.trim(),
            domicile: domicile.trim(),
            province: provInput.trim(),
            category: catInput,
            need: need.trim() || "Asesmen awal",
            officer: "Petugas Aktif",
            status: "Menunggu Validasi",
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal menambah data penduduk.");
        return;
      }
      setNik("");
      setName("");
      setDomicile("");
      setNeed("");
      setShowForm(false);
      await loadData();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  const residents = useMemo(() => {
    return records.map((r) => ({
      id: r.id,
      nik: String(r.payload?.nik || "-"),
      name: String(r.payload?.name || "Tanpa Nama"),
      initials: initialsFrom(String(r.payload?.name || "LP")),
      domicile: String(r.payload?.domicile || "-"),
      province: String(r.payload?.province || "Lainnya"),
      category: String(r.payload?.category || "Umum"),
      need: String(r.payload?.need || "-"),
      officer: String(r.payload?.officer || "-"),
      status: String(r.payload?.status || "Menunggu Validasi"),
    }));
  }, [records]);

  const provinces = useMemo(
    () => ["Semua", ...Array.from(new Set(residents.map((r) => r.province)))],
    [residents]
  );
  const categories = useMemo(
    () => ["Semua", ...Array.from(new Set(residents.map((r) => r.category)))],
    [residents]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return residents.filter((r) => {
      if (province !== "Semua" && r.province !== province) return false;
      if (category !== "Semua" && r.category !== category) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.domicile.toLowerCase().includes(q)
      );
    });
  }, [residents, query, province, category]);

  const verifiedCount = residents.filter((r) => r.status === "Terverifikasi").length;
  const pendingCount = residents.length - verifiedCount;
  const verifiedPct =
    residents.length > 0
      ? ((verifiedCount / residents.length) * 100).toFixed(1).replace(".", ",")
      : "0";

  return (
    <div className="space-y-6">
      {/* Dark Summary Banner */}
      <div className="rounded-xl bg-[#272B30] text-white grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
        <div className="p-6">
          <Eyebrow className="!text-[#9AA3AE]">Database Terpusat</Eyebrow>
          <div className="mt-2 text-[30px] font-semibold tracking-[-0.02em]">
            {residents.length.toLocaleString("id-ID")}
          </div>
          <div className="mt-1 text-[11.5px] text-[#9AA3AE]">
            profil penduduk tercatat
          </div>
        </div>
        <div className="p-6 flex flex-col justify-center">
          <div className="text-[24px] font-semibold tracking-[-0.02em]">
            {verifiedPct}%
          </div>
          <div className="mt-1 text-[11.5px] text-[#9AA3AE]">Terverifikasi</div>
        </div>
        <div className="p-6 flex flex-col justify-center">
          <div className="text-[24px] font-semibold tracking-[-0.02em]">
            {pendingCount}
          </div>
          <div className="mt-1 text-[11.5px] text-[#9AA3AE]">
            Menunggu validasi
          </div>
        </div>
        <div className="p-6 flex flex-col justify-center">
          <div className="text-[24px] font-semibold tracking-[-0.02em]">
            {provinces.length - 1}
          </div>
          <div className="mt-1 text-[11.5px] text-[#9AA3AE]">Provinsi terjangkau</div>
        </div>
      </div>

      {/* Table Card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Data Terstruktur · RESIDENT</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Database Bank
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#64748B] px-4 text-[12px] font-semibold text-white hover:bg-[#566377] transition-colors cursor-pointer"
          >
            <Icon name="plus" size={14} />
            <span>{showForm ? "Tutup Form" : "Tambah Penduduk"}</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleAdd}
            className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                NIK
              </label>
              <input
                type="text"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="3201xxxxxxxxxx01"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Domisili
              </label>
              <input
                type="text"
                value={domicile}
                onChange={(e) => setDomicile(e.target.value)}
                placeholder="Kec. Coblong, Bandung"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Provinsi
              </label>
              <input
                type="text"
                value={provInput}
                onChange={(e) => setProvInput(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Kategori
              </label>
              <select
                value={catInput}
                onChange={(e) => setCatInput(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              >
                <option value="Prioritas Tinggi">Prioritas Tinggi</option>
                <option value="Terdampak Langsung">Terdampak Langsung</option>
                <option value="Belum Terjangkau">Belum Terjangkau</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Kebutuhan Utama
              </label>
              <input
                type="text"
                value={need}
                onChange={(e) => setNeed(e.target.value)}
                placeholder="Pangan & kesehatan"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            {error && (
              <p className="sm:col-span-3 text-[12px] text-[#B42318]">{error}</p>
            )}
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Menyimpan..." : "Simpan Data Penduduk"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className="flex-1 min-w-[220px] flex items-center gap-2 h-10 rounded-lg border border-[#E5E7EB] px-3 text-[#8A94A0]">
            <Icon name="search" size={14} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIK, domisili, atau nama penduduk..."
              className="flex-1 bg-transparent text-[12.5px] text-[#1F2328] placeholder:text-[#9AA3AE] outline-none"
            />
          </label>

          <select
            aria-label="Filter Provinsi"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] text-[#1F2328] outline-none"
          >
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p === "Semua" ? "Semua Provinsi" : p}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Kategori"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] text-[#1F2328] outline-none"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "Semua" ? "Semua Kategori" : c}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                <th className="py-3 pr-4">ID / NIK</th>
                <th className="py-3 px-4">Nama Lengkap</th>
                <th className="py-3 px-4">Domisili</th>
                <th className="py-3 px-4">Kategori / Kebutuhan</th>
                <th className="py-3 px-4">Petugas</th>
                <th className="py-3 pl-4">Status Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#FAFAFB]">
                  <td className="py-3.5 pr-4 font-mono text-[12px] text-[#4B525B]">
                    {r.nik}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <Avatar initials={r.initials} />
                      <span className="font-medium text-[#1F2328]">{r.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#4B525B]">{r.domicile}</td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-[#1F2328]">{r.category}</div>
                    <div className="text-[11.5px] text-[#8A94A0]">{r.need}</div>
                  </td>
                  <td className="py-3.5 px-4 text-[#4B525B]">{r.officer}</td>
                  <td className="py-3.5 pl-4">
                    <Badge
                      tone={r.status === "Terverifikasi" ? "green" : "amber"}
                    >
                      {r.status}
                    </Badge>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#8A94A0]">
                    Tidak ada data penduduk yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
