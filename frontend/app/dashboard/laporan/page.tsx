"use client";

import React, { useCallback, useEffect, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, PageIntro } from "@/components/dashboard/ui";
import { hasPermission } from "@/lib/auth/rbac";

type AttachmentItem = {
  url: string;
  filename?: string;
  mimeType?: string;
};

type FieldReport = {
  id: string;
  summary: string;
  status: "SUBMITTED" | "REVISION" | "VALIDATED";
  reviewNote?: string | null;
  attachments?: AttachmentItem[] | null;
  createdAt: string;
  userId?: string | null;
  authorId?: string | null;
  unit?: { id?: string; name: string } | null;
  event?: { id?: string; title: string } | null;
  author?: { id?: string; fullName: string } | null;
  verifier?: { fullName: string } | null;
};

type AuditLogRow = {
  id: string;
  action: string;
  entityName: string;
  createdAt: string;
  actor?: { fullName: string } | null;
};

type UnitOption = { id: string; name: string };
type EventOption = { id: string; title: string };

export default function ReportsPage() {
  const [reports, setReports] = useState<FieldReport[]>([]);
  const [audits, setAudits] = useState<AuditLogRow[]>([]);
  const [unitsList, setUnitsList] = useState<UnitOption[]>([]);
  const [eventsList, setEventsList] = useState<EventOption[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [myUserId, setMyUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const canExport = hasPermission(myPermissions, "analytics:export");
  const canCreateReport = hasPermission(myPermissions, "reports:create");
  const canVerifyReport = hasPermission(myPermissions, "reports:verify");
  const canUpdateOwnReport = hasPermission(myPermissions, "reports:update_own");

  const [summaryInput, setSummaryInput] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [submitting, setSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Modal Dialog State (pengganti window.prompt)
  const [modalMode, setModalMode] = useState<"REVISION" | "RESUBMIT" | null>(null);
  const [modalReport, setModalReport] = useState<FieldReport | null>(null);
  const [modalText, setModalText] = useState("");
  const [modalFile, setModalFile] = useState<File | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalSaving, setModalSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, repRes, unRes, evRes] = await Promise.all([
        fetch("/api/backend/auth/me"),
        fetch("/api/backend/reports"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/ops/events"),
      ]);

      let perms: string[] = [];
      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.success) {
          if (Array.isArray(meJson.data?.permissions)) {
            perms = meJson.data.permissions;
            setMyPermissions(perms);
          }
          const uid = meJson.data?.id || meJson.data?.user?.id;
          if (uid) {
            setMyUserId(uid);
          }
        }
      }

      if (repRes.ok) {
        const repJson = await repRes.json();
        if (repJson.success && Array.isArray(repJson.data)) {
          setReports(repJson.data);
        }
      }
      if (unRes.ok) {
        const unJson = await unRes.json();
        if (unJson.success && Array.isArray(unJson.data)) {
          setUnitsList(unJson.data);
          if (unJson.data[0]) setSelectedUnitId((prev) => prev || unJson.data[0].id);
        }
      }
      if (evRes.ok) {
        const evJson = await evRes.json();
        if (evJson.success && Array.isArray(evJson.data)) {
          setEventsList(evJson.data);
        }
      }
      if (hasPermission(perms, "audit:read")) {
        const audRes = await fetch("/api/backend/admin/audit?limit=10");
        if (audRes.ok) {
          const audJson = await audRes.json();
          if (audJson.success && Array.isArray(audJson.data)) {
            setAudits(audJson.data);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function uploadFileToBackend(file: File): Promise<AttachmentItem | null> {
    const fd = new FormData();
    fd.append("file", file);
    const upRes = await fetch("/api/backend/reports/upload", { method: "POST", body: fd });
    const upJson = await upRes.json();
    if (!upRes.ok || !upJson.success || !upJson.data?.key) {
      throw new Error(upJson.message || "Gagal mengunggah lampiran.");
    }
    return {
      url: upJson.data.key,
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
    };
  }

  async function handleOpenAttachment(att: AttachmentItem) {
    if (att.url.startsWith("http://") || att.url.startsWith("https://")) {
      window.open(att.url, "_blank", "noopener,noreferrer");
      return;
    }
    const res = await fetch(`/api/backend/reports/presign-download?key=${encodeURIComponent(att.url)}`);
    const json = await res.json();
    if (res.ok && json.success && json.data?.url) {
      window.open(json.data.url, "_blank", "noopener,noreferrer");
    } else {
      setActionMessage(json.message || "Gagal membuka lampiran.");
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!summaryInput.trim()) return;
    setSubmitting(true);
    setActionMessage(null);
    try {
      const attachments: AttachmentItem[] = [];
      if (reportFile) {
        const uploaded = await uploadFileToBackend(reportFile);
        if (uploaded) attachments.push(uploaded);
      }
      const res = await fetch("/api/backend/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: summaryInput.trim(),
          unitId: selectedUnitId || null,
          eventId: selectedEventId || null,
          attachments,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionMessage(json.message || "Gagal mengirim laporan.");
        return;
      }
      setSummaryInput("");
      setSelectedEventId("");
      setReportFile(null);
      setActionMessage("Laporan lapangan berhasil dikirim (status: SUBMITTED).");
      window.dispatchEvent(new Event("lumbung:refresh-notifications"));
      await loadAll();
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Gagal mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(rep: FieldReport, decision: "VALIDATED" | "REVISION") {
    setActionMessage(null);
    if (decision === "REVISION") {
      setModalMode("REVISION");
      setModalReport(rep);
      setModalText("");
      setModalError(null);
      return;
    }

    const res = await fetch(`/api/backend/reports/${rep.id}/verify`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setActionMessage(json.message || "Gagal memverifikasi laporan.");
      return;
    }
    setActionMessage("Laporan berhasil divalidasi (VALIDATED).");
    window.dispatchEvent(new Event("lumbung:refresh-notifications"));
    await loadAll();
  }

  function openResubmitModal(rep: FieldReport) {
    setActionMessage(null);
    setModalMode("RESUBMIT");
    setModalReport(rep);
    setModalText(rep.summary);
    setModalFile(null);
    setModalError(null);
  }

  async function handleModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!modalReport || !modalMode) return;
    const trimmed = modalText.trim();
    if (modalMode === "REVISION" && trimmed.length < 3) {
      setModalError("Catatan revisi minimal 3 karakter.");
      return;
    }
    if (modalMode === "RESUBMIT" && trimmed.length < 5) {
      setModalError("Ringkasan revisi minimal 5 karakter.");
      return;
    }

    setModalSaving(true);
    setModalError(null);
    try {
      let attachmentsPayload: AttachmentItem[] | undefined;
      if (modalMode === "RESUBMIT" && modalFile) {
        const uploaded = await uploadFileToBackend(modalFile);
        if (uploaded) {
          attachmentsPayload = [...(modalReport.attachments || []), uploaded];
        }
      }

      const url =
        modalMode === "REVISION"
          ? `/api/backend/reports/${modalReport.id}/verify`
          : `/api/backend/reports/${modalReport.id}/resubmit`;
      const payload =
        modalMode === "REVISION"
          ? { decision: "REVISION", reviewNote: trimmed }
          : {
              summary: trimmed,
              ...(attachmentsPayload ? { attachments: attachmentsPayload } : {}),
            };

      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setModalError(json.message || "Gagal menyimpan perubahan.");
        return;
      }

      setActionMessage(
        modalMode === "REVISION"
          ? "Laporan dikembalikan ke Operator untuk revisi (REVISION)."
          : "Revisi laporan berhasil dikirim ulang (SUBMITTED)."
      );
      setModalMode(null);
      setModalReport(null);
      window.dispatchEvent(new Event("lumbung:refresh-notifications"));
      await loadAll();
    } finally {
      setModalSaving(false);
    }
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
        note="Seluruh laporan lapangan mengikuti alur verifikasi BPMN (SUBMITTED → REVISION → RESUBMIT → VALIDATED) dan terhubung ke Unit serta Kegiatan."
      />

      {/* Action Cards (Permission-Driven) */}
      {(canExport || canCreateReport) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {canExport && (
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
          )}

          {canCreateReport && (
            <Card
              className={`p-6 ${canExport ? "md:col-span-2" : "md:col-span-3"} flex flex-col justify-between`}
            >
              <div>
                <Eyebrow>Input Laporan Baru (UC-09)</Eyebrow>
                <h3 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                  Kirim Laporan Lapangan
                </h3>
                <p className="mt-1 text-[12px] text-[#6B7480]">
                  Menunggu Verifikasi: {submittedCount} · Perlu Revisi: {revisionCount} · Valid:{" "}
                  {validatedCount}
                </p>
              </div>

              <form onSubmit={handleSubmitReport} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                      Unit / Sub-Unit Pelapor
                    </label>
                    <select
                      value={selectedUnitId}
                      onChange={(e) => setSelectedUnitId(e.target.value)}
                      className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                    >
                      <option value="">Unit Pusat / Otomatis</option>
                      {unitsList.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                      Terkait Kegiatan / Event (Opsional)
                    </label>
                    <select
                      value={selectedEventId}
                      onChange={(e) => setSelectedEventId(e.target.value)}
                      className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                    >
                      <option value="">-- Laporan Umum --</option>
                      {eventsList.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer">
                    <span>
                      {reportFile ? `Lampiran: ${reportFile.name.slice(0, 20)}` : "Lampirkan Foto / PDF (Opsional)"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      capture="environment"
                      onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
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
          )}
        </div>
      )}

      {/* Field Reports Verification Table */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Eyebrow>Alur Verifikasi BPMN</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Daftar Laporan Lapangan
            </h2>
          </div>
          <select
            aria-label="Filter status laporan"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] text-[#1F2328] outline-none"
          >
            <option value="ALL">Semua Status ({reports.length})</option>
            <option value="SUBMITTED">Menunggu Verifikasi ({submittedCount})</option>
            <option value="REVISION">Perlu Revisi ({revisionCount})</option>
            <option value="VALIDATED">Tervalidasi ({validatedCount})</option>
          </select>
        </div>
        {!canCreateReport && actionMessage && (
          <p className="mt-2 text-[12px] text-[#3B4EA0]">{actionMessage}</p>
        )}

        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {loading ? (
            <p className="py-4 text-[13px] text-[#8A94A0]">Memuat laporan...</p>
          ) : reports.filter((r) => statusFilter === "ALL" || r.status === statusFilter).length === 0 ? (
            <p className="py-4 text-[13px] text-[#8A94A0]">
              Belum ada laporan lapangan pada filter ini.
            </p>
          ) : (
            reports
              .filter((r) => statusFilter === "ALL" || r.status === statusFilter)
              .map((rep) => {
              const isMyReport =
                (rep.userId && rep.userId === myUserId) ||
                (rep.authorId && rep.authorId === myUserId) ||
                (rep.author?.id && rep.author.id === myUserId);
              const canResubmit =
                rep.status === "REVISION" && (canUpdateOwnReport || isMyReport);

              return (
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
                      {rep.unit?.name || "Unit Pusat"}
                      {rep.event?.title ? ` · Kegiatan: ${rep.event.title}` : ""} · Oleh{" "}
                      {rep.author?.fullName || "Operator"} ·{" "}
                      {new Date(rep.createdAt).toLocaleString("id-ID")}
                      {rep.reviewNote ? ` · Revisi: ${rep.reviewNote}` : ""}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {Array.isArray(rep.attachments) && rep.attachments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleOpenAttachment(rep.attachments![0])}
                        className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11.5px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                      >
                        Lihat Lampiran ({rep.attachments.length})
                      </button>
                    )}
                    {canResubmit && (
                      <button
                        type="button"
                        onClick={() => openResubmitModal(rep)}
                        className="h-8 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
                      >
                        Edit &amp; Kirim Ulang
                      </button>
                    )}
                    {canVerifyReport && rep.status !== "VALIDATED" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleVerify(rep, "VALIDATED")}
                          className="h-8 rounded-lg bg-[#E8F1EC] px-3 text-[11.5px] font-semibold text-[#2E5B42] hover:bg-[#d7e9df] cursor-pointer"
                        >
                          Validasi
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerify(rep, "REVISION")}
                          className="h-8 rounded-lg bg-[#FEF3C7] px-3 text-[11.5px] font-semibold text-[#92400E] hover:bg-[#fde68a] cursor-pointer"
                        >
                          Minta Revisi
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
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

      {/* Custom Modal Dialog (Pengganti window.prompt) */}
      {modalMode && modalReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-4"
          >
            <div>
              <Eyebrow>
                {modalMode === "REVISION" ? "Verifikasi Laporan · Minta Revisi" : "Perbaikan Laporan"}
              </Eyebrow>
              <h3 className="mt-1 text-[16px] font-semibold text-[#1F2328]">
                {modalMode === "REVISION"
                  ? "Masukkan Catatan Revisi untuk Operator"
                  : "Perbarui Ringkasan Laporan"}
              </h3>
              <p className="mt-1 text-[12px] text-[#6B7480] line-clamp-2">
                Laporan: {modalReport.summary}
              </p>
              {modalMode === "RESUBMIT" && modalReport.reviewNote && (
                <div className="mt-2 rounded-lg border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-[12px] text-[#92400E]">
                  <strong>Catatan Verifikator:</strong> {modalReport.reviewNote}
                </div>
              )}
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-3">
              <textarea
                rows={4}
                autoFocus
                value={modalText}
                onChange={(e) => setModalText(e.target.value)}
                placeholder={
                  modalMode === "REVISION"
                    ? "Tuliskan bagian yang perlu diperbaiki atau dilengkapi oleh Operator..."
                    : "Tuliskan ringkasan laporan yang sudah diperbaiki..."
                }
                className="w-full rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3 text-[13px] text-[#1F2328] outline-none focus:bg-white focus:border-[#64748B]"
                required
              />
              {modalMode === "RESUBMIT" && (
                <label className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 text-[12px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer">
                  <span>
                    {modalFile ? `Lampiran baru: ${modalFile.name}` : "Tambah / Ganti Lampiran Revisi (Opsional)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    capture="environment"
                    onChange={(e) => setModalFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              )}
              {modalError && <p className="text-[12px] text-[#B42318]">{modalError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={modalSaving}
                  onClick={() => {
                    setModalMode(null);
                    setModalReport(null);
                  }}
                  className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-4 text-[12px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={modalSaving}
                  className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-semibold text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
                >
                  {modalSaving
                    ? "Menyimpan..."
                    : modalMode === "REVISION"
                    ? "Kirim Catatan Revisi"
                    : "Kirim Ulang Laporan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
