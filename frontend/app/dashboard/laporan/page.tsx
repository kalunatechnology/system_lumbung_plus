"use client";

import React, { useCallback, useEffect, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, PageIntro } from "@/components/dashboard/ui";

type FieldReport = {
  id: string;
  summary: string;
  status: "SUBMITTED" | "REVISION" | "VALIDATED";
  reviewNote?: string | null;
  createdAt: string;
  unit?: { name: string } | null;
  author?: { fullName: string } | null;
  verifier?: { fullName: string } | null;
};

type AuditLogRow = {
  id: string;
  action: string;
  entityName: string;
  createdAt: string;
  actor?: { fullName: string } | null;
};

export default function ReportsPage() {
  const [reports, setReports] = useState<FieldReport[]>([]);
  const [audits, setAudits] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [summaryInput, setSummaryInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, audRes] = await Promise.all([
        fetch("/api/backend/reports"),
        fetch("/api/backend/admin/audit?limit=10"),
      ]);
      const repJson = await repRes.json();
      if (repJson.success && Array.isArray(repJson.data)) {
        setReports(repJson.data);
      }
      if (audRes.ok) {
        const audJson = await audRes.json();
        if (audJson.success && Array.isArray(audJson.data)) {
          setAudits(audJson.data);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!summaryInput.trim()) return;
    setSubmitting(true);
    setActionMessage(null);
    try {
      const res = await fetch("/api/backend/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summary: summaryInput.trim(), attachments: [] }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionMessage(json.message || "Gagal mengirim laporan.");
        return;
      }
      setSummaryInput("");
      setActionMessage("Laporan lapangan berhasil dikirim (status: SUBMITTED).");
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(id: string, decision: "VALIDATED" | "REVISION") {
    setActionMessage(null);
    let reviewNote: string | undefined;
    if (decision === "REVISION") {
      const note = window.prompt("Masukkan catatan revisi untuk operator:");
      if (!note || note.trim().length < 3) return;
      reviewNote = note.trim();
    }

    const res = await fetch(`/api/backend/reports/${id}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, reviewNote }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setActionMessage(json.message || "Gagal memverifikasi laporan.");
      return;
    }
    setActionMessage(`Status laporan diperbarui menjadi ${decision}.`);
    await loadAll();
  }

  function handleExportCsv() {
    window.location.href = "/api/backend/analytics/export?format=csv";
  }

  const submittedCount = reports.filter((r) => r.status === "SUBMITTED").length;
  const revisionCount = reports.filter((r) => r.status === "REVISION").length;
  const validatedCount = reports.filter((r) => r.status === "VALIDATED").length;

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Pusat Dokumentasi & Verifikasi"
        title="Laporan yang jelas. Keputusan yang akurat."
        note="Seluruh laporan lapangan mengikuti alur verifikasi BPMN (SUBMITTED → VALIDATED / REVISION) dan dapat diekspor ke CSV."
      />

      {/* 3 Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-[11px] font-mono text-[#8A94A0]">01</span>
              <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center">
                <Icon name="file" size={15} />
              </span>
            </div>
            <h3 className="mt-5 text-[16px] font-medium text-[#1F2328]">
              Ekspor Laporan Evaluasi
            </h3>
            <p className="mt-2 text-[12.5px] leading-[1.6] text-[#6B7480]">
              Unduh seluruh rekapitulasi laporan lapangan organisasi dalam format CSV dari MySQL.
            </p>
          </div>
          <div className="mt-6 pt-4 border-t border-[#E5E7EB]">
            <div className="flex items-center justify-between text-[11px] text-[#8A94A0] mb-4">
              <span>CSV · UTF-8</span>
              <span>{reports.length} laporan</span>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="w-full h-10 rounded-lg bg-[#272B30] text-white text-[12.5px] font-medium px-4 flex items-center justify-between hover:bg-[#1b1e22] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Icon name="download" size={14} />
                <span>Ekspor CSV</span>
              </span>
              <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </Card>

        <Card className="p-6 md:col-span-2 flex flex-col justify-between">
          <div>
            <Eyebrow>Input Laporan Baru (UC-09)</Eyebrow>
            <h3 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Kirim Laporan Lapangan
            </h3>
            <p className="mt-1 text-[12px] text-[#6B7480]">
              Menunggu Verifikasi: {submittedCount} · Perlu Revisi: {revisionCount} · Valid: {validatedCount}
            </p>
          </div>

          <form onSubmit={handleSubmitReport} className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={summaryInput}
              onChange={(e) => setSummaryInput(e.target.value)}
              placeholder="Tuliskan ringkasan kondisi lapangan, distribusi, atau kendala..."
              className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3 text-[13px] text-[#1F2328] outline-none focus:bg-white focus:border-[#93A2B6]"
              required
            />
            {actionMessage && (
              <p className="text-[12px] text-[#3B4EA0]">{actionMessage}</p>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-lg bg-[#64748B] px-5 text-[12.5px] font-semibold text-white hover:bg-[#566377] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? "Mengirim..." : "Kirim Laporan"}
              </button>
            </div>
          </form>
        </Card>
      </div>

      {/* Field Reports Verification Table */}
      <Card className="p-6">
        <Eyebrow>Alur Verifikasi BPMN</Eyebrow>
        <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
          Daftar Laporan Lapangan
        </h2>

        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {loading ? (
            <p className="py-4 text-[13px] text-[#8A94A0]">Memuat laporan...</p>
          ) : reports.length === 0 ? (
            <p className="py-4 text-[13px] text-[#8A94A0]">
              Belum ada laporan lapangan.
            </p>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="py-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[13.5px] font-medium text-[#1F2328]">
                      {rep.summary}
                    </span>
                    <Badge
                      tone={
                        rep.status === "VALIDATED"
                          ? "green"
                          : rep.status === "REVISION"
                          ? "amber"
                          : "slate"
                      }
                    >
                      {rep.status}
                    </Badge>
                  </div>
                  <div className="text-[11.5px] text-[#8A94A0] mt-1">
                    {rep.unit?.name || "Unit Pusat"} · Oleh{" "}
                    {rep.author?.fullName || "Operator"} ·{" "}
                    {new Date(rep.createdAt).toLocaleString("id-ID")}
                    {rep.reviewNote ? ` · Revisi: ${rep.reviewNote}` : ""}
                  </div>
                </div>

                {rep.status !== "VALIDATED" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleVerify(rep.id, "VALIDATED")}
                      className="h-8 rounded-lg bg-[#E8F1EC] px-3 text-[11.5px] font-semibold text-[#2E5B42] hover:bg-[#d7e9df] cursor-pointer"
                    >
                      Validasi
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerify(rep.id, "REVISION")}
                      className="h-8 rounded-lg bg-[#FEF3C7] px-3 text-[11.5px] font-semibold text-[#92400E] hover:bg-[#fde68a] cursor-pointer"
                    >
                      Minta Revisi
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Audit Trail */}
      {audits.length > 0 && (
        <Card className="p-6">
          <Eyebrow>Riwayat Audit Organisasi</Eyebrow>
          <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
            Aktivitas Terakhir
          </h2>

          <div className="mt-4 divide-y divide-[#E5E7EB]">
            {audits.map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px]"
              >
                <div>
                  <span className="font-mono font-semibold text-[#1F2328]">
                    {item.action}
                  </span>{" "}
                  <span className="text-[#6B7480]">
                    pada {item.entityName} · oleh{" "}
                    {item.actor?.fullName || "Sistem"}
                  </span>
                </div>
                <span className="text-[11.5px] text-[#8A94A0]">
                  {new Date(item.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
