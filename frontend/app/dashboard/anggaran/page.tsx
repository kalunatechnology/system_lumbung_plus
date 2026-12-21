"use client";

import React, { useCallback, useEffect, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, ProgressBar, rupiah } from "@/components/dashboard/ui";

type BudgetRecord = {
  id: string;
  payload: {
    name?: string;
    planned?: number;
    realized?: number;
    status?: string;
  };
};

export default function BudgetPage() {
  const [rows, setRows] = useState<BudgetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [planned, setPlanned] = useState("");
  const [realized, setRealized] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/backend/data?category=BUDGET");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setRows(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const p = Number(planned);
    const r = Number(realized);
    if (!name.trim() || Number.isNaN(p) || p <= 0 || Number.isNaN(r) || r < 0) {
      setError("Isi nama pos, alokasi rencana (> 0), dan realisasi dengan benar.");
      return;
    }
    setSaving(true);
    try {
      const status = r / p > 0.75 ? "Perlu Pantauan" : "Sesuai Rencana";
      const res = await fetch("/api/backend/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "BUDGET",
          payload: { name: name.trim(), planned: p, realized: r, status },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal menyimpan pos anggaran.");
        return;
      }
      setName("");
      setPlanned("");
      setRealized("");
      setShowForm(false);
      await loadData();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  const lines = rows.map((row) => ({
    id: row.id,
    name: String(row.payload?.name || "Pos Anggaran"),
    planned: Number(row.payload?.planned || 0),
    realized: Number(row.payload?.realized || 0),
    status: String(row.payload?.status || "Sesuai Rencana"),
  }));

  const totalPlanned = lines.reduce((acc, b) => acc + b.planned, 0);
  const totalRealized = lines.reduce((acc, b) => acc + b.realized, 0);
  const totalRemaining = totalPlanned - totalRealized;
  const totalPctNum = totalPlanned > 0 ? (totalRealized / totalPlanned) * 100 : 0;
  const totalPct = totalPctNum.toFixed(1).replace(".", ",");

  return (
    <div className="space-y-6">
      {/* 3 Budget Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[12px] font-medium text-[#6B7480]">
              Total Pagu Anggaran
            </span>
            <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center">
              <Icon name="wallet" size={15} />
            </span>
          </div>
          <div className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-[#1F2328] truncate">
            {rupiah(totalPlanned)}
          </div>
          <p className="mt-2.5 text-[11.5px] text-[#8A94A0]">
            {lines.length} pos anggaran aktif
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[12px] font-medium text-[#6B7480]">
              Dana Terdistribusi
            </span>
            <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center">
              <Icon name="arrowRight" size={15} />
            </span>
          </div>
          <div className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-[#1F2328] truncate">
            {rupiah(totalRealized)}
          </div>
          <ProgressBar value={totalPctNum} className="mt-3" />
          <p className="mt-2.5 text-[11.5px] text-[#8A94A0]">
            {totalPct}% dari total pagu
          </p>
        </Card>

        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <span className="text-[12px] font-medium text-[#6B7480]">
              Sisa Saldo Operasional
            </span>
            <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center">
              <Icon name="database" size={15} />
            </span>
          </div>
          <div className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-[#1F2328] truncate">
            {rupiah(totalRemaining)}
          </div>
          <p className="mt-2.5 text-[11.5px] text-[#8A94A0]">
            Tersedia untuk operasi berjalan
          </p>
        </Card>
      </div>

      {/* Allocation Table */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Data Terstruktur · BUDGET</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Alokasi dan Realisasi Anggaran
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#64748B] px-4 text-[12px] font-semibold text-white hover:bg-[#566377] transition-colors cursor-pointer"
          >
            <Icon name="plus" size={14} />
            <span>{showForm ? "Tutup Form" : "Catat Pengeluaran"}</span>
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Nama Pos Anggaran
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Pengadaan Tenda Posko"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Alokasi Rencana (Rp)
              </label>
              <input
                type="number"
                value={planned}
                onChange={(e) => setPlanned(e.target.value)}
                placeholder="50000000"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Realisasi (Rp)
              </label>
              <input
                type="number"
                value={realized}
                onChange={(e) => setRealized(e.target.value)}
                placeholder="25000000"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            {error && (
              <p className="sm:col-span-4 text-[12px] text-[#B42318]">{error}</p>
            )}
            <div className="sm:col-span-4 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Menyimpan..." : "Simpan Pos Anggaran"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                <th className="py-3 pr-4">Pos Anggaran</th>
                <th className="py-3 px-4">Alokasi Rencana</th>
                <th className="py-3 px-4">Realisasi Terpakai</th>
                <th className="py-3 px-4">Persentase Serapan</th>
                <th className="py-3 px-4">Sisa Anggaran</th>
                <th className="py-3 pl-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {lines.map((line) => {
                const pct =
                  line.planned > 0
                    ? Math.round((line.realized / line.planned) * 100)
                    : 0;
                const rem = line.planned - line.realized;
                return (
                  <tr key={line.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-4 pr-4 font-medium text-[#1F2328]">
                      {line.name}
                    </td>
                    <td className="py-4 px-4 text-[#4B525B] tabular-nums">
                      {rupiah(line.planned)}
                    </td>
                    <td className="py-4 px-4 text-[#4B525B] tabular-nums">
                      {rupiah(line.realized)}
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <ProgressBar value={pct} className="w-20" />
                        <span className="text-[12px] text-[#4B525B] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 text-[#4B525B] tabular-nums">
                      {rupiah(rem)}
                    </td>
                    <td className="py-4 pl-4">
                      <Badge
                        tone={line.status === "Sesuai Rencana" ? "green" : "amber"}
                      >
                        {line.status}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
              {!loading && lines.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#8A94A0]">
                    Belum ada data anggaran. Klik &quot;Catat Pengeluaran&quot; untuk menambahkan.
                  </td>
                </tr>
              )}
            </tbody>
            {lines.length > 0 && (
              <tfoot>
                <tr className="bg-[#272B30] text-white text-[13px] font-semibold">
                  <td className="py-3.5 px-4 rounded-l-lg">Total Anggaran</td>
                  <td className="py-3.5 px-4 tabular-nums">{rupiah(totalPlanned)}</td>
                  <td className="py-3.5 px-4 tabular-nums">{rupiah(totalRealized)}</td>
                  <td className="py-3.5 px-4 tabular-nums">{totalPct}%</td>
                  <td className="py-3.5 px-4 tabular-nums">{rupiah(totalRemaining)}</td>
                  <td className="py-3.5 px-4 rounded-r-lg" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </Card>
    </div>
  );
}
