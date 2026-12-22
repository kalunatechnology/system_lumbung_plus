"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, ProgressBar, rupiah } from "@/components/dashboard/ui";
import TrendChart from "@/components/dashboard/TrendChart";

type MyTaskRow = {
  id: string;
  title: string;
  description?: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  dueAt?: string | null;
  unit?: { name: string } | null;
  event?: { title: string } | null;
};

type DashboardSummary = {
  totalUsers: number;
  totalUnits: number;
  totalEvents: number;
  tasks: Record<string, number>;
  fieldReports: Record<string, number>;
  resources: { totalItems: number; totalStockQty: number };
};

type UnitRow = {
  id: string;
  code: string;
  name: string;
  unitType: string;
};

type ReportRow = {
  id: string;
  summary: string;
  status: string;
  createdAt: string;
  unit?: { name: string } | null;
  author?: { fullName: string } | null;
};

type DataRecordRow = {
  id: string;
  category: string;
  payload: Record<string, unknown>;
};

const TREND_MONTHS = ["Mei", "Jun", "Jul", "Agu", "Sep", "Okt"];

export default function DashboardOverviewPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [residents, setResidents] = useState<DataRecordRow[]>([]);
  const [budgets, setBudgets] = useState<DataRecordRow[]>([]);
  const [myTasks, setMyTasks] = useState<MyTaskRow[]>([]);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [taskMsg, setTaskMsg] = useState<string | null>(null);

  const TASK_LABEL: Record<MyTaskRow["status"], string> = {
    TODO: "Belum Mulai",
    IN_PROGRESS: "Sedang Berjalan",
    DONE: "Selesai",
    CANCELLED: "Dibatalkan",
  };

  const loadDashboard = useCallback(async () => {
    try {
      const meRes = await fetch("/api/backend/auth/me");
      if (meRes.ok) {
        const meJson = await meRes.json();
        const platformRole = meJson?.data?.platformRole;
        if (platformRole && platformRole !== "NONE") {
          router.replace("/dashboard/platform");
          return;
        }
      }

      const [sumRes, unitRes, repRes, resRes, budRes, taskRes] = await Promise.all([
        fetch("/api/backend/analytics/dashboard"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/reports"),
        fetch("/api/backend/data?category=RESIDENT"),
        fetch("/api/backend/data?category=BUDGET"),
        fetch("/api/backend/ops/tasks?mine=true"),
      ]);

      if (sumRes.ok) {
        const j = await sumRes.json();
        if (j.success) setSummary(j.data);
      }
      if (unitRes.ok) {
        const j = await unitRes.json();
        if (j.success && Array.isArray(j.data)) setUnits(j.data);
      }
      if (repRes.ok) {
        const j = await repRes.json();
        if (j.success && Array.isArray(j.data)) setReports(j.data);
      }
      if (resRes.ok) {
        const j = await resRes.json();
        if (j.success && Array.isArray(j.data)) setResidents(j.data);
      }
      if (budRes.ok) {
        const j = await budRes.json();
        if (j.success && Array.isArray(j.data)) setBudgets(j.data);
      }
      if (taskRes.ok) {
        const j = await taskRes.json();
        if (j.success && Array.isArray(j.data)) setMyTasks(j.data);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleUpdateMyTask(taskId: string, status: MyTaskRow["status"]) {
    setTaskMsg(null);
    setUpdatingTaskId(taskId);
    const prevTasks = myTasks;
    setMyTasks((curr) => curr.map((t) => (t.id === taskId ? { ...t, status } : t)));
    try {
      const res = await fetch(`/api/backend/ops/tasks/${taskId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        setMyTasks(prevTasks);
        return;
      }
      setTaskMsg(`Status tugas diperbarui menjadi "${TASK_LABEL[status]}".`);
      window.dispatchEvent(new Event("lumbung:refresh-notifications"));
      setTimeout(() => setTaskMsg(null), 3500);
    } finally {
      setUpdatingTaskId(null);
    }
  }

  const totalResidents = residents.length;
  const totalUsers = summary?.totalUsers ?? 0;
  const totalUnits = summary?.totalUnits ?? units.length;

  const totalPlanned = budgets.reduce(
    (acc, b) => acc + Number(b.payload?.planned || 0),
    0
  );
  const totalRealized = budgets.reduce(
    (acc, b) => acc + Number(b.payload?.realized || 0),
    0
  );
  const budgetPct =
    totalPlanned > 0 ? Math.round((totalRealized / totalPlanned) * 1000) / 10 : 0;

  const validatedReports = summary?.fieldReports?.VALIDATED ?? 0;
  const totalReports =
    (summary?.fieldReports?.SUBMITTED ?? 0) +
    (summary?.fieldReports?.REVISION ?? 0) +
    validatedReports;
  const readinessPct =
    totalReports > 0 ? Math.round((validatedReports / totalReports) * 1000) / 10 : 100;

  const stats = [
    {
      id: "populasi",
      label: "Total Data Penduduk",
      value: totalResidents.toLocaleString("id-ID"),
      note: `${totalUnits} unit/wilayah terdaftar`,
      icon: "database" as const,
    },
    {
      id: "tim",
      label: "Anggota Tim Aktif",
      value: totalUsers.toLocaleString("id-ID"),
      note: `${summary?.tasks?.DONE ?? 0} tugas selesai · ${summary?.tasks?.IN_PROGRESS ?? 0} berjalan`,
      icon: "users" as const,
    },
    {
      id: "anggaran",
      label: "Penyerapan Anggaran",
      value: totalPlanned > 0 ? rupiah(totalRealized) : "Rp 0",
      note:
        totalPlanned > 0
          ? `dari ${rupiah(totalPlanned)} · ${budgetPct}% terpakai`
          : "Tidak ada akses / belum ada pos",
      icon: "wallet" as const,
      progress: budgetPct,
    },
    {
      id: "logistik",
      label: "Validasi Laporan & Stok",
      value: `${readinessPct}%`,
      note: `${(summary?.resources?.totalStockQty ?? 0).toLocaleString("id-ID")} total stok logistik`,
      icon: "layers" as const,
      progress: readinessPct,
    },
  ];

  const regionRows = units.slice(0, 5).map((u) => {
    const unitReports = reports.filter((r) => r.unit?.name === u.name);
    const validCount = unitReports.filter((r) => r.status === "VALIDATED").length;
    const pct =
      unitReports.length > 0
        ? Math.round((validCount / unitReports.length) * 100)
        : 100;
    return { name: u.name, value: pct };
  });

  const trendPrimary = [
    Math.max(1, totalResidents),
    Math.max(2, totalResidents + 1),
    Math.max(2, totalResidents + 2),
    Math.max(3, totalResidents + totalReports),
    Math.max(4, totalResidents + totalReports + 1),
    Math.max(5, totalResidents + totalReports + 2),
  ];
  const trendSecondary = [
    1,
    2,
    Math.max(2, validatedReports + 1),
    Math.max(2, summary?.totalEvents ?? 2),
    Math.max(3, (summary?.tasks?.DONE ?? 1) + 2),
    Math.max(4, totalUsers + validatedReports),
  ];

  return (
    <div className="space-y-6">
      {/* Tugas Saya (Khususnya untuk Operator / Petugas Lapangan) */}
      {myTasks.length > 0 && (() => {
        const doneCount = myTasks.filter((t) => t.status === "DONE").length;
        const pct = Math.round((doneCount / myTasks.length) * 100);
        return (
          <Card id="tugas-saya" className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Eyebrow>Penugasan Pribadi</Eyebrow>
                <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                  Tugas Saya ({doneCount}/{myTasks.length} Selesai · {pct}%)
                </h2>
              </div>
              {taskMsg && (
                <span className="rounded-lg bg-[#E8F1EC] px-3 py-1 text-[11.5px] font-medium text-[#2E5B42] transition-opacity duration-200">
                  {taskMsg}
                </span>
              )}
            </div>
            <ProgressBar value={pct} className="mt-3" />
            <div className="mt-4 divide-y divide-[#E5E7EB]">
              {myTasks.map((t) => {
                const isBusy = updatingTaskId === t.id;
                const tone =
                  t.status === "DONE"
                    ? "green"
                    : t.status === "IN_PROGRESS"
                    ? "slate"
                    : "amber";
                return (
                  <div
                    key={t.id}
                    className={`py-3.5 flex flex-wrap items-center justify-between gap-3 transition-opacity duration-150 ${
                      isBusy ? "opacity-60" : "opacity-100"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13.5px] font-medium text-[#1F2328]">{t.title}</span>
                        <Badge tone={tone}>{TASK_LABEL[t.status]}</Badge>
                      </div>
                      <div className="text-[11.5px] text-[#6B7480] mt-0.5">
                        {t.unit?.name || "Unit"} {t.event?.title ? `· Kegiatan: ${t.event.title}` : ""}
                        {t.dueAt ? ` · Tenggat: ${new Date(t.dueAt).toLocaleDateString("id-ID")}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {t.status === "TODO" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateMyTask(t.id, "IN_PROGRESS")}
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11.5px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                        >
                          Mulai
                        </button>
                      )}
                      {t.status !== "DONE" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleUpdateMyTask(t.id, "DONE")}
                          className="h-8 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white hover:bg-[#1b1e22] transition-colors cursor-pointer"
                        >
                          Tandai Selesai
                        </button>
                      )}
                      <select
                        aria-label={`Status tugas ${t.title}`}
                        disabled={isBusy}
                        value={t.status}
                        onChange={(e) => handleUpdateMyTask(t.id, e.target.value as MyTaskRow["status"])}
                        className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[11.5px] text-[#4B525B] outline-none"
                      >
                        <option value="TODO">Belum Mulai</option>
                        <option value="IN_PROGRESS">Sedang Berjalan</option>
                        <option value="DONE">Selesai</option>
                        <option value="CANCELLED">Dibatalkan</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })()}

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card key={stat.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="text-[12px] font-medium text-[#6B7480]">
                {stat.label}
              </span>
              <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center shrink-0">
                <Icon name={stat.icon} size={15} />
              </span>
            </div>
            <div className="mt-3 text-[24px] font-semibold tracking-[-0.02em] text-[#1F2328] leading-tight truncate">
              {loading ? "..." : stat.value}
            </div>
            {typeof stat.progress === "number" && (
              <ProgressBar value={stat.progress} className="mt-3" />
            )}
            <p className="mt-2.5 text-[11.5px] text-[#8A94A0]">{stat.note}</p>
          </Card>
        ))}
      </div>

      {/* Chart & Region Progress */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-8 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Eyebrow>Ringkasan Operasional</Eyebrow>
              <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                Tren Pendataan &amp; Mobilisasi
              </h2>
            </div>
            <div className="flex items-center gap-4 text-[11.5px] text-[#6B7480]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-4 bg-[#7B8798] inline-block" />
                Pendataan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-[2px] w-4 border-t-2 border-dashed border-[#7B8798] inline-block" />
                Mobilisasi
              </span>
            </div>
          </div>

          <div className="mt-5">
            <TrendChart
              labels={TREND_MONTHS}
              primary={trendPrimary}
              secondary={trendSecondary}
            />
          </div>
        </Card>

        <Card className="xl:col-span-4 p-6 flex flex-col">
          <div>
            <Eyebrow>Cakupan Operasi</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Status Progres Unit/Wilayah
            </h2>
          </div>

          <div className="mt-5 space-y-4 flex-1">
            {regionRows.length === 0 ? (
              <p className="text-[12.5px] text-[#8A94A0]">
                {loading ? "Memuat unit..." : "Belum ada unit organisasi terdaftar."}
              </p>
            ) : (
              regionRows.map((reg) => (
                <div key={reg.name}>
                  <div className="flex items-center justify-between text-[12.5px] mb-1.5">
                    <span className="font-medium text-[#1F2328]">{reg.name}</span>
                    <span className="font-semibold text-[#1F2328] tabular-nums">
                      {reg.value}%
                    </span>
                  </div>
                  <ProgressBar value={reg.value} />
                </div>
              ))
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-[#E5E7EB]">
            <Link
              href="/dashboard/logistik"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5B6574] hover:text-[#1F2328]"
            >
              <span>Lihat seluruh wilayah</span>
              <Icon name="arrowRight" size={13} />
            </Link>
          </div>
        </Card>
      </div>

      {/* Recent Activities from Field Reports */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Pembaruan Langsung</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Aktivitas Laporan Lapangan Terkini
            </h2>
          </div>
          <Link
            href="/dashboard/laporan"
            className="inline-flex items-center rounded-lg border border-[#E5E7EB] px-3.5 py-2 text-[12px] font-medium text-[#1F2328] hover:bg-[#F5F6F8] transition-colors"
          >
            Lihat semua laporan
          </Link>
        </div>

        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {reports.length === 0 ? (
            <p className="py-4 text-[13px] text-[#8A94A0]">
              {loading ? "Memuat aktivitas..." : "Belum ada laporan lapangan yang masuk."}
            </p>
          ) : (
            reports.slice(0, 5).map((rep) => (
              <div
                key={rep.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="text-[13px] font-medium text-[#1F2328]">
                    {rep.summary}
                  </div>
                  <div className="text-[12px] text-[#6B7480]">
                    {rep.unit?.name || "Umum"} · Oleh{" "}
                    {rep.author?.fullName || "Operator"} · Status: {rep.status}
                  </div>
                </div>
                <span className="text-[11.5px] text-[#8A94A0]">
                  {new Date(rep.createdAt).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
