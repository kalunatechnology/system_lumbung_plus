"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, ProgressBar, rupiah } from "@/components/dashboard/ui";
import { hasPermission } from "@/lib/auth/rbac";

type LedgerEntry = {
  id: string;
  entryType: string;
  allocatedDelta: number;
  committedDelta: number;
  actualDelta: number;
  sourceId?: string;
  actorName: string;
  note: string;
  createdAt: string;
};

type ReservationItem = {
  id: string;
  amount: number;
  remainingAmount: number;
  recognizedAmount: number;
  releasedAmount: number;
  status: "PENDING_APPROVAL" | "OPEN" | "PARTIALLY_RELEASED" | "RELEASED" | "RECOGNIZED" | "REJECTED";
  overBudgetEscalation?: boolean;
  description: string;
  reference?: string;
  createdBy?: string;
  createdByName?: string;
  createdAt: string;
  decisionNote?: string | null;
};

type RevisionItem = {
  id: string;
  revisionType: "INCREASE" | "DECREASE";
  amount: number;
  reason: string;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  requestedBy?: string;
  requestedByName?: string;
  requestedAt: string;
  decisionNote?: string | null;
};

type TransferItem = {
  id: string;
  fromBudgetId: string;
  fromBudgetName: string;
  toBudgetId: string;
  toBudgetName: string;
  amount: number;
  reason: string;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  requestedBy?: string;
  requestedByName?: string;
  requestedAt: string;
  decisionNote?: string | null;
};

type BudgetItem = {
  id: string;
  code: string;
  name: string;
  description: string;
  budgetType: "OPERATING" | "CAPITAL" | "CAMPAIGN";
  controlPolicy: "HARD_STOP" | "APPROVAL_ESCALATION" | "SOFT_WARNING";
  fiscalYear: string;
  lifecycleStatus: "DRAFT" | "PENDING_APPROVAL" | "ACTIVE" | "REJECTED" | "CLOSED";
  allocated: number;
  committed: number;
  realized: number;
  available: number;
  overBudget: boolean;
  absorptionPct: number;
  status: string;
  unitId?: string | null;
  unit?: { id: string; code: string; name: string } | null;
  createdBy?: string;
  submittedBy?: string | null;
  submittedByName?: string | null;
  approvedBy?: string | null;
  approvalNote?: string | null;
  reservations: ReservationItem[];
  revisions: RevisionItem[];
  transfers: TransferItem[];
  ledger: LedgerEntry[];
};

type SummaryData = {
  totalBudgets: number;
  totalAllocated: number;
  totalCommitted: number;
  totalActual: number;
  totalAvailable: number;
  overBudgetCount: number;
  pendingApprovalCount: number;
};

type UnitOption = { id: string; code: string; name: string; depth?: number; path?: string };
type TabKey = "budgets" | "approvals" | "ledger";

function lifecycleTone(status: string): "green" | "amber" | "red" | "neutral" {
  if (status === "ACTIVE" || status === "APPROVED" || status === "RECOGNIZED") return "green";
  if (status === "PENDING_APPROVAL" || status === "PARTIALLY_RELEASED" || status === "OPEN") return "amber";
  if (status === "REJECTED") return "red";
  return "neutral";
}

function policyLabel(policy: string): string {
  if (policy === "HARD_STOP") return "Hard Stop";
  if (policy === "APPROVAL_ESCALATION") return "Eskalasi Approval";
  return "Soft Warning";
}

function formatDelta(val: number): string {
  if (!val) return "—";
  const sign = val > 0 ? "+" : "-";
  return `${sign}${rupiah(Math.abs(val))}`;
}

export default function BudgetPage() {
  const [tab, setTab] = useState<TabKey>("budgets");
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [summary, setSummary] = useState<SummaryData>({
    totalBudgets: 0,
    totalAllocated: 0,
    totalCommitted: 0,
    totalActual: 0,
    totalAvailable: 0,
    overBudgetCount: 0,
    pendingApprovalCount: 0,
  });
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [myUserId, setMyUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(t);
  }, [feedback]);

  // Workspace Pos Anggaran terpilih
  const [selectedBudgetId, setSelectedBudgetId] = useState<string | null>(null);

  // Form Buat Pos Anggaran (Draft)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fCode, setFCode] = useState("");
  const [fName, setFName] = useState("");
  const [fDesc, setFDesc] = useState("");
  const [fType, setFType] = useState<"OPERATING" | "CAPITAL" | "CAMPAIGN">("OPERATING");
  const [fPolicy, setFPolicy] = useState<"HARD_STOP" | "APPROVAL_ESCALATION" | "SOFT_WARNING">("HARD_STOP");
  const [fYear, setFYear] = useState("2026");

  useEffect(() => {
    setFYear(String(new Date().getFullYear()));
  }, []);
  const [fPlanned, setFPlanned] = useState("");
  const [fUnitId, setFUnitId] = useState("");

  // Form Reservasi / Komitmen
  const [resAmount, setResAmount] = useState("");
  const [resDesc, setResDesc] = useState("");
  const [resRef, setResRef] = useState("");

  // Form Adendum / Revisi
  const [revType, setRevType] = useState<"INCREASE" | "DECREASE">("INCREASE");
  const [revAmount, setRevAmount] = useState("");
  const [revReason, setRevReason] = useState("");

  // Form Reversal / Storno
  const [stornoAmount, setStornoAmount] = useState("");
  const [stornoNote, setStornoNote] = useState("");

  // Form Transfer Antar-Pos
  const [trfFromId, setTrfFromId] = useState("");
  const [trfToId, setTrfToId] = useState("");
  const [trfAmount, setTrfAmount] = useState("");
  const [trfReason, setTrfReason] = useState("");

  // Modal Keputusan (Approve/Reject) & Settle (Recognize/Release)
  const [decisionModal, setDecisionModal] = useState<{
    title: string;
    subtitle: string;
    endpoint: string;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState("");

  const [settleModal, setSettleModal] = useState<{
    budgetId: string;
    reservation: ReservationItem;
    action: "RECOGNIZE" | "RELEASE";
  } | null>(null);
  const [settleAmount, setSettleAmount] = useState("");
  const [settleNote, setSettleNote] = useState("");

  const isWildcard = myPermissions.includes("*");
  const canMake = hasPermission(myPermissions, "budget:manage", "budget:create_line", "expenses:create");
  const canApprove = hasPermission(
    myPermissions,
    "expenses:approve",
    "budget:approve_addendum",
    "budget:approve_reallocation",
    "approvals:decide"
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, bRes, uRes] = await Promise.all([
        fetch("/api/backend/auth/me"),
        fetch("/api/backend/budgets"),
        fetch("/api/backend/admin/units"),
      ]);
      if (meRes.ok) {
        const mj = await meRes.json();
        if (mj.success && mj.data) {
          if (Array.isArray(mj.data.permissions)) setMyPermissions(mj.data.permissions);
          if (mj.data.id) setMyUserId(mj.data.id);
        }
      }
      if (bRes.ok) {
        const bj = await bRes.json();
        if (bj.success && bj.data) {
          setBudgets(Array.isArray(bj.data.budgets) ? bj.data.budgets : []);
          if (bj.data.summary) setSummary(bj.data.summary);
        }
      }
      if (uRes.ok) {
        const uj = await uRes.json();
        if (uj.success && Array.isArray(uj.data)) {
          setUnits(uj.data);
          if (uj.data[0]) setFUnitId((prev) => prev || uj.data[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const sortedUnits = useMemo(
    () => [...units].sort((a, b) => (a.path || a.code).localeCompare(b.path || b.code)),
    [units]
  );

  const filteredBudgets = useMemo(() => {
    if (statusFilter === "ALL") return budgets;
    return budgets.filter((b) => b.lifecycleStatus === statusFilter);
  }, [budgets, statusFilter]);

  const activeBudgets = useMemo(
    () => budgets.filter((b) => b.lifecycleStatus === "ACTIVE"),
    [budgets]
  );

  const selectedBudget = useMemo(
    () => budgets.find((b) => b.id === selectedBudgetId) || null,
    [budgets, selectedBudgetId]
  );

  const pendingApprovals = useMemo(() => {
    const queue: Array<{
      key: string;
      kind: "POS_ANGGARAN" | "ESKALASI_KOMITMEN" | "ADENDUM_PAGU" | "TRANSFER_PAGU";
      title: string;
      subtitle: string;
      amount: number;
      requesterId?: string | null;
      requesterName: string;
      approveEndpoint: string;
    }> = [];

    for (const b of budgets) {
      if (b.lifecycleStatus === "PENDING_APPROVAL") {
        queue.push({
          key: `plan-${b.id}`,
          kind: "POS_ANGGARAN",
          title: `Aktivasi Pos: ${b.name}`,
          subtitle: `${b.code} · ${b.unit?.name || "Unit Pusat"} · ${policyLabel(b.controlPolicy)}`,
          amount: b.allocated,
          requesterId: b.submittedBy || b.createdBy,
          requesterName: b.submittedByName || "Bendahara",
          approveEndpoint: `/api/backend/budgets/${b.id}/decide`,
        });
      }
      for (const r of b.reservations) {
        if (r.status === "PENDING_APPROVAL") {
          queue.push({
            key: `res-${r.id}`,
            kind: "ESKALASI_KOMITMEN",
            title: `Eskalasi Over-Budget: ${r.description}`,
            subtitle: `Pos: ${b.name} (${b.code}) · Ref: ${r.reference || "-"}`,
            amount: r.amount,
            requesterId: r.createdBy,
            requesterName: r.createdByName || "Bendahara",
            approveEndpoint: `/api/backend/budgets/${b.id}/reservations/${r.id}/decide`,
          });
        }
      }
      for (const rv of b.revisions) {
        if (rv.status === "PENDING_APPROVAL") {
          queue.push({
            key: `rev-${rv.id}`,
            kind: "ADENDUM_PAGU",
            title: `Adendum ${rv.revisionType === "INCREASE" ? "Tambah" : "Kurangi"} Pagu: ${b.name}`,
            subtitle: `Alasan: ${rv.reason}`,
            amount: rv.amount,
            requesterId: rv.requestedBy,
            requesterName: rv.requestedByName || "Bendahara",
            approveEndpoint: `/api/backend/budgets/${b.id}/revisions/${rv.id}/decide`,
          });
        }
      }
      for (const t of b.transfers) {
        if (t.status === "PENDING_APPROVAL") {
          queue.push({
            key: `trf-${t.id}`,
            kind: "TRANSFER_PAGU",
            title: `Transfer: ${t.fromBudgetName} → ${t.toBudgetName}`,
            subtitle: `Alasan: ${t.reason}`,
            amount: t.amount,
            requesterId: t.requestedBy,
            requesterName: t.requestedByName || "Bendahara",
            approveEndpoint: `/api/backend/budgets/${b.id}/transfers/${t.id}/decide`,
          });
        }
      }
    }
    return queue;
  }, [budgets]);

  const allLedgerEntries = useMemo(() => {
    const entries: Array<LedgerEntry & { budgetName: string; budgetCode: string }> = [];
    for (const b of budgets) {
      for (const e of b.ledger) {
        entries.push({ ...e, budgetName: b.name, budgetCode: b.code });
      }
    }
    return entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [budgets]);

  async function apiAction(url: string, body: unknown, successMsg: string) {
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Operasi anggaran gagal.");
        return false;
      }
      setFeedback(successMsg);
      await loadAll();
      return true;
    } catch {
      setError("Gagal terhubung ke server.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateBudget(e: React.FormEvent) {
    e.preventDefault();
    const plannedNum = Number(fPlanned);
    if (!fName.trim() || !Number.isFinite(plannedNum) || plannedNum <= 0) {
      setError("Nama pos dan pagu rencana (> 0) wajib diisi.");
      return;
    }
    const ok = await apiAction(
      "/api/backend/budgets",
      {
        code: fCode.trim() || undefined,
        name: fName.trim(),
        description: fDesc.trim() || undefined,
        budgetType: fType,
        controlPolicy: fPolicy,
        fiscalYear: fYear,
        planned: plannedNum,
        unitId: fUnitId || null,
      },
      `Draft pos anggaran "${fName.trim()}" berhasil dibuat. Ajukan untuk persetujuan agar menjadi ACTIVE.`
    );
    if (ok) {
      setFCode("");
      setFName("");
      setFDesc("");
      setFPlanned("");
      setShowCreateForm(false);
    }
  }

  async function handleCreateReservation(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBudget) return;
    const amt = Number(resAmount);
    if (!Number.isFinite(amt) || amt <= 0 || !resDesc.trim()) {
      setError("Nominal komitmen (> 0) dan keterangan wajib diisi.");
      return;
    }
    const ok = await apiAction(
      `/api/backend/budgets/${selectedBudget.id}/reservations`,
      { amount: amt, description: resDesc.trim(), reference: resRef.trim() || undefined },
      "Komitmen/reservasi dana berhasil dicatat."
    );
    if (ok) {
      setResAmount("");
      setResDesc("");
      setResRef("");
    }
  }

  async function handleCreateRevision(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBudget) return;
    const amt = Number(revAmount);
    if (!Number.isFinite(amt) || amt <= 0 || revReason.trim().length < 3) {
      setError("Nominal adendum (> 0) dan alasan minimal 3 karakter wajib diisi.");
      return;
    }
    const ok = await apiAction(
      `/api/backend/budgets/${selectedBudget.id}/revisions`,
      { revisionType: revType, amount: amt, reason: revReason.trim() },
      "Pengajuan adendum pagu dikirim ke antrean Persetujuan (Maker-Checker)."
    );
    if (ok) {
      setRevAmount("");
      setRevReason("");
    }
  }

  async function handleReverseActual(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBudget) return;
    const amt = Number(stornoAmount);
    if (!Number.isFinite(amt) || amt <= 0 || stornoNote.trim().length < 3) {
      setError("Nominal storno (> 0) dan alasan wajib diisi.");
      return;
    }
    const ok = await apiAction(
      `/api/backend/budgets/${selectedBudget.id}/reverse`,
      { amount: amt, note: stornoNote.trim() },
      "Reversal/Storno realisasi dicatat ke Buku Besar Anggaran."
    );
    if (ok) {
      setStornoAmount("");
      setStornoNote("");
    }
  }

  async function handleCreateTransfer(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(trfAmount);
    if (!trfFromId || !trfToId || !Number.isFinite(amt) || amt <= 0 || trfReason.trim().length < 3) {
      setError("Lengkapi pos asal, pos tujuan, nominal (> 0), dan alasan transfer.");
      return;
    }
    const ok = await apiAction(
      "/api/backend/budgets/transfers",
      { fromBudgetId: trfFromId, toBudgetId: trfToId, amount: amt, reason: trfReason.trim() },
      "Pengajuan transfer pagu berhasil dikirim ke antrean Persetujuan."
    );
    if (ok) {
      setTrfAmount("");
      setTrfReason("");
    }
  }

  async function handleDecisionSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!decisionModal) return;
    if (decisionModal.decision === "REJECTED" && decisionNote.trim().length < 3) {
      setError("Alasan penolakan wajib diisi minimal 3 karakter.");
      return;
    }
    const ok = await apiAction(
      decisionModal.endpoint,
      { decision: decisionModal.decision, note: decisionNote.trim() || undefined },
      decisionModal.decision === "APPROVED" ? "Pengajuan berhasil disetujui." : "Pengajuan telah ditolak."
    );
    if (ok) {
      setDecisionModal(null);
      setDecisionNote("");
    }
  }

  async function handleSettleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!settleModal) return;
    const amt = Number(settleAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError("Nominal wajib lebih besar dari 0.");
      return;
    }
    const ok = await apiAction(
      `/api/backend/budgets/${settleModal.budgetId}/reservations/${settleModal.reservation.id}/settle`,
      { action: settleModal.action, amount: amt, note: settleNote.trim() || undefined },
      settleModal.action === "RECOGNIZE"
        ? "Realisasi/pencairan LPJ berhasil diakui ke Buku Besar."
        : "Sisa komitmen berhasil dilepas kembali ke Sisa Pagu Tersedia."
    );
    if (ok) {
      setSettleModal(null);
      setSettleAmount("");
      setSettleNote("");
    }
  }

  const totalPctNum =
    summary.totalAllocated > 0
      ? Math.min(100, ((summary.totalCommitted + summary.totalActual) / summary.totalAllocated) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Floating Toast Notification (selalu terlihat di layar, tidak perlu scroll ke atas) */}
      {(error || feedback) && (
        <div className="fixed top-5 right-5 z-[60] max-w-md w-[calc(100vw-2.5rem)] transition-all duration-300 animate-in fade-in slide-in-from-top-2">
          <div
            className={`rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm flex items-start justify-between gap-3 text-[12.5px] ${
              error
                ? "border-[#F3C4C0] bg-[#FEF2F2]/95 text-[#B42318]"
                : "border-[#B7DFC8] bg-[#EFFAF3]/95 text-[#2E5B42]"
            }`}
          >
            <div className="leading-relaxed">
              <div className="font-semibold text-[12px] mb-0.5">
                {error ? "Aksi Ditolak / Peringatan" : "Berhasil"}
              </div>
              <p>{error || feedback}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setFeedback(null);
              }}
              className="shrink-0 rounded-md px-1.5 py-0.5 text-[13px] opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 4 KPI Cards — Standar Budgeting Engine */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5 transition-shadow duration-200 hover:shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6B7480]">Total Pagu (Allocated)</span>
            <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center shrink-0">
              <Icon name="wallet" size={15} />
            </span>
          </div>
          <div
            title={rupiah(summary.totalAllocated)}
            className="mt-3 text-[16px] xl:text-[17px] font-semibold tracking-[-0.02em] text-[#1F2328] tabular-nums whitespace-nowrap"
          >
            {rupiah(summary.totalAllocated)}
          </div>
          <p className="mt-2 text-[11.5px] text-[#8A94A0]">{summary.totalBudgets} pos anggaran tercatat</p>
        </Card>

        <Card className="p-5 transition-shadow duration-200 hover:shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6B7480]">Komitmen (Committed)</span>
            <span className="h-8 w-8 rounded-lg bg-[#FEF3C7] text-[#B45309] inline-flex items-center justify-center shrink-0">
              <Icon name="layers" size={15} />
            </span>
          </div>
          <div
            title={rupiah(summary.totalCommitted)}
            className="mt-3 text-[16px] xl:text-[17px] font-semibold tracking-[-0.02em] text-[#1F2328] tabular-nums whitespace-nowrap"
          >
            {rupiah(summary.totalCommitted)}
          </div>
          <p className="mt-2 text-[11.5px] text-[#8A94A0]">Reservasi dana aktif (belum LPJ)</p>
        </Card>

        <Card className="p-5 transition-shadow duration-200 hover:shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6B7480]">Realisasi Cair (Actual)</span>
            <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center shrink-0">
              <Icon name="arrowRight" size={15} />
            </span>
          </div>
          <div
            title={rupiah(summary.totalActual)}
            className="mt-3 text-[16px] xl:text-[17px] font-semibold tracking-[-0.02em] text-[#1F2328] tabular-nums whitespace-nowrap"
          >
            {rupiah(summary.totalActual)}
          </div>
          <ProgressBar value={totalPctNum} className="mt-2.5" />
          <p className="mt-1.5 text-[11.5px] text-[#8A94A0]">
            Serapan total: {totalPctNum.toFixed(1).replace(".", ",")}%
          </p>
        </Card>

        <Card className="p-5 transition-shadow duration-200 hover:shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-medium text-[#6B7480]">Sisa Tersedia (Available)</span>
            <span className="h-8 w-8 rounded-lg bg-[#F4F5F7] text-[#64748B] inline-flex items-center justify-center shrink-0">
              <Icon name="database" size={15} />
            </span>
          </div>
          <div
            title={rupiah(summary.totalAvailable)}
            className={`mt-3 text-[16px] xl:text-[17px] font-semibold tracking-[-0.02em] tabular-nums whitespace-nowrap ${
              summary.totalAvailable < 0 ? "text-[#B42318]" : "text-[#1F2328]"
            }`}
          >
            {rupiah(summary.totalAvailable)}
          </div>
          <p className="mt-2 text-[11.5px] text-[#8A94A0]">
            {summary.pendingApprovalCount > 0
              ? `${summary.pendingApprovalCount} antrean menunggu approval`
              : summary.overBudgetCount > 0
              ? `${summary.overBudgetCount} pos berstatus Over-Budget`
              : "Pagu dalam batas aman"}
          </p>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "budgets", label: `Pos Anggaran & Kontrol (${budgets.length})` },
            {
              key: "approvals",
              label: `Antrean Approval & Transfer (${pendingApprovals.length})`,
            },
            { key: "ledger", label: `Buku Besar Anggaran (${allLedgerEntries.length})` },
          ] as Array<{ key: TabKey; label: string }>
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`h-10 rounded-lg px-4 text-[12.5px] font-medium transition-colors cursor-pointer ${
              tab === item.key
                ? "bg-[#272B30] text-white"
                : "bg-white border border-[#E5E7EB] text-[#4B525B] hover:bg-[#F5F6F8]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: POS ANGGARAN & WORKSPACE */}
      {tab === "budgets" && (
        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Eyebrow>Budgeting Engine · Standar Kontrol Pagu</Eyebrow>
                <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                  Daftar Pos Anggaran &amp; Lifecycle
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
                {canMake && (
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
                  >
                    <Icon name="plus" size={14} />
                    <span>{showCreateForm ? "Tutup Form" : "Buat Pos Anggaran"}</span>
                  </button>
                )}
              </div>
            </div>

            {showCreateForm && canMake && (
              <form
                onSubmit={handleCreateBudget}
                className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Nama Pos Anggaran
                  </label>
                  <input
                    type="text"
                    value={fName}
                    onChange={(e) => setFName(e.target.value)}
                    placeholder="Misal: Logistik & Mobilisasi Wilayah Jabar"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Kode Pos (Opsional)
                  </label>
                  <input
                    type="text"
                    value={fCode}
                    onChange={(e) => setFCode(e.target.value)}
                    placeholder="BDG-2026-01"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Jenis Anggaran
                  </label>
                  <select
                    value={fType}
                    onChange={(e) => setFType(e.target.value as "OPERATING" | "CAPITAL" | "CAMPAIGN")}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                  >
                    <option value="OPERATING">OPERATING (Operasional)</option>
                    <option value="CAMPAIGN">CAMPAIGN (Kegiatan Kampanye)</option>
                    <option value="CAPITAL">CAPITAL (Pengadaan Aset)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Kebijakan Kontrol Pagu
                  </label>
                  <select
                    value={fPolicy}
                    onChange={(e) =>
                      setFPolicy(
                        e.target.value as "HARD_STOP" | "APPROVAL_ESCALATION" | "SOFT_WARNING"
                      )
                    }
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                  >
                    <option value="HARD_STOP">HARD_STOP (Tolak Over-Budget)</option>
                    <option value="APPROVAL_ESCALATION">APPROVAL_ESCALATION (Minta Approval)</option>
                    <option value="SOFT_WARNING">SOFT_WARNING (Izinkan dgn Peringatan)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Unit / Kawasan
                  </label>
                  <select
                    value={fUnitId}
                    onChange={(e) => setFUnitId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                  >
                    {sortedUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {`Level ${u.depth ?? 0} · ${u.name}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Pagu Rencana (Rp)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={fPlanned}
                    onChange={(e) => setFPlanned(e.target.value)}
                    placeholder="100000000"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Tahun Fiskal
                  </label>
                  <input
                    type="text"
                    value={fYear}
                    onChange={(e) => setFYear(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Catatan / Tujuan
                  </label>
                  <input
                    type="text"
                    value={fDesc}
                    onChange={(e) => setFDesc(e.target.value)}
                    placeholder="Ringkasan peruntukan pos"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? "Menyimpan..." : "Simpan sebagai Draft"}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.1em] uppercase text-[#8A94A0]">
                    <th className="py-3 pr-3">Pos Anggaran</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Pagu</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Komitmen</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Realisasi</th>
                    <th className="py-3 px-2.5 text-right whitespace-nowrap">Sisa Tersedia</th>
                    <th className="py-3 px-2.5 whitespace-nowrap">Status</th>
                    <th className="py-3 pl-2.5 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[12px]">
                  {filteredBudgets.map((b) => {
                    const isSelf = !isWildcard && (b.submittedBy === myUserId || b.createdBy === myUserId);
                    return (
                      <tr
                        key={b.id}
                        className={`transition-colors duration-150 hover:bg-[#FAFAFB] ${selectedBudgetId === b.id ? "bg-[#F4F6F9]" : ""}`}
                      >
                        <td className="py-3.5 pr-3 min-w-[200px]">
                          <div className="font-medium text-[#1F2328] text-[12.5px]">{b.name}</div>
                          <div className="mt-0.5 text-[11px] text-[#8A94A0]">
                            {b.code} · {b.unit?.name || "Unit Pusat"} ·{" "}
                            <span className="font-medium text-[#4B525B]">{policyLabel(b.controlPolicy)}</span>
                          </div>
                          {b.approvalNote && (
                            <div className="mt-0.5 text-[11px] text-[#6B7480]">
                              Catatan: {b.approvalNote}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap text-[#1F2328] font-medium">
                          {rupiah(b.allocated)}
                        </td>
                        <td className="py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap text-[#B45309]">
                          {rupiah(b.committed)}
                        </td>
                        <td className="py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap text-[#4B525B]">
                          {rupiah(b.realized)}
                        </td>
                        <td
                          className={`py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap font-semibold ${
                            b.available < 0 ? "text-[#B42318]" : "text-[#2E5B42]"
                          }`}
                        >
                          {rupiah(b.available)}
                        </td>
                        <td className="py-3.5 px-2.5 whitespace-nowrap">
                          <Badge tone={lifecycleTone(b.lifecycleStatus)}>{b.lifecycleStatus}</Badge>
                        </td>
                        <td className="py-3.5 pl-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex justify-end gap-1.5">
                            {(b.lifecycleStatus === "DRAFT" || b.lifecycleStatus === "REJECTED") && canMake && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  apiAction(
                                    `/api/backend/budgets/${b.id}/submit`,
                                    {},
                                    `Pos "${b.name}" berhasil diajukan untuk persetujuan.`
                                  )
                                }
                                className="h-7 rounded-md bg-[#272B30] px-2.5 text-[11px] font-medium text-white hover:bg-[#1b1e22] transition-colors cursor-pointer"
                              >
                                Ajukan
                              </button>
                            )}
                            {b.lifecycleStatus === "PENDING_APPROVAL" && canApprove && !isSelf && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecisionNote("");
                                    setDecisionModal({
                                      title: `Setujui & Aktifkan: ${b.name}`,
                                      subtitle: `Pagu ${rupiah(b.allocated)} akan dicatat sebagai BASELINE di Buku Besar.`,
                                      endpoint: `/api/backend/budgets/${b.id}/decide`,
                                      decision: "APPROVED",
                                    });
                                  }}
                                  className="h-7 rounded-md bg-[#2E5B42] px-2.5 text-[11px] font-medium text-white hover:bg-[#244834] transition-colors cursor-pointer"
                                >
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDecisionNote("");
                                    setDecisionModal({
                                      title: `Tolak Pos Anggaran: ${b.name}`,
                                      subtitle: "Wajib sertakan alasan penolakan.",
                                      endpoint: `/api/backend/budgets/${b.id}/decide`,
                                      decision: "REJECTED",
                                    });
                                  }}
                                  className="h-7 rounded-md border border-[#F3C4C0] bg-[#FEF2F2] px-2.5 text-[11px] font-medium text-[#B42318] transition-colors cursor-pointer"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                            {b.lifecycleStatus === "ACTIVE" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setSelectedBudgetId(b.id)}
                                  className="h-7 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                                >
                                  Kelola
                                </button>
                                {canApprove && (isWildcard || b.approvedBy !== myUserId) && (
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() =>
                                      apiAction(
                                        `/api/backend/budgets/${b.id}/close`,
                                        { note: "Penutupan periode anggaran" },
                                        `Pos anggaran "${b.name}" berhasil ditutup (CLOSED).`
                                      )
                                    }
                                    className="h-7 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-medium text-[#6B7480] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                                  >
                                    Tutup
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {!loading && filteredBudgets.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#8A94A0]">
                        Tidak ada pos anggaran pada filter ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* SLIDE-OVER DRAWER WORKSPACE POS ANGGARAN (Smooth Animation) */}
          <div
            className={`fixed inset-0 z-40 transition-opacity duration-300 ${
              selectedBudget ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          >
            <div
              className="absolute inset-0 bg-black/35 backdrop-blur-[1px]"
              onClick={() => setSelectedBudgetId(null)}
            />
            <div
              className={`absolute right-0 top-0 h-full w-full max-w-2xl bg-white shadow-2xl border-l border-[#E5E7EB] overflow-y-auto transition-transform duration-300 ease-out ${
                selectedBudget ? "translate-x-0" : "translate-x-full"
              }`}
            >
              {selectedBudget && (
                <div className="p-6 space-y-6">
                  <div className="flex items-start justify-between gap-3 border-b border-[#E5E7EB] pb-4 sticky top-0 bg-white/95 backdrop-blur-sm z-10 -mx-6 px-6 pt-1">
                    <div>
                      <Eyebrow>Workspace Kontrol Pos · {selectedBudget.code}</Eyebrow>
                      <h3 className="mt-1 text-[16px] font-semibold text-[#1F2328]">
                        {selectedBudget.name}
                      </h3>
                      <p className="mt-0.5 text-[12px] text-[#6B7480]">
                        Unit: {selectedBudget.unit?.name || "Unit Pusat"} · Kebijakan:{" "}
                        <strong>{policyLabel(selectedBudget.controlPolicy)}</strong> · Sisa Tersedia:{" "}
                        <strong className={selectedBudget.available < 0 ? "text-[#B42318]" : "text-[#2E5B42]"}>
                          {rupiah(selectedBudget.available)}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedBudgetId(null)}
                      className="h-8 rounded-lg border border-[#E5E7EB] px-3 text-[12px] text-[#4B525B] hover:bg-[#F5F6F8] transition-colors cursor-pointer shrink-0"
                    >
                      ✕ Tutup
                    </button>
                  </div>

                  {/* Ringkasan Mini 3 Saldo di dalam Drawer */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3">
                      <div className="text-[10.5px] text-[#8A94A0] uppercase tracking-wider">Pagu</div>
                      <div className="mt-1 text-[13.5px] font-semibold text-[#1F2328] tabular-nums">
                        {rupiah(selectedBudget.allocated)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFBEB] p-3">
                      <div className="text-[10.5px] text-[#B45309] uppercase tracking-wider">Komitmen</div>
                      <div className="mt-1 text-[13.5px] font-semibold text-[#B45309] tabular-nums">
                        {rupiah(selectedBudget.committed)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-[#E5E7EB] bg-[#EFFAF3] p-3">
                      <div className="text-[10.5px] text-[#2E5B42] uppercase tracking-wider">Sisa Tersedia</div>
                      <div
                        className={`mt-1 text-[13.5px] font-semibold tabular-nums ${
                          selectedBudget.available < 0 ? "text-[#B42318]" : "text-[#2E5B42]"
                        }`}
                      >
                        {rupiah(selectedBudget.available)}
                      </div>
                    </div>
                  </div>

                  {/* 1. Komitmen / Reservasi Dana */}
                  <div className="space-y-3">
                    <h4 className="text-[13.5px] font-semibold text-[#1F2328]">
                      1. Komitmen / Reservasi Dana &amp; Pencairan (LPJ)
                    </h4>
                    {canMake && (
                      <form
                        onSubmit={handleCreateReservation}
                        className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                              Nominal Komitmen (Rp)
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={resAmount}
                              onChange={(e) => setResAmount(e.target.value)}
                              placeholder="25000000"
                              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none focus:border-[#272B30] transition-colors"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                              No. Referensi (Opsional)
                            </label>
                            <input
                              type="text"
                              value={resRef}
                              onChange={(e) => setResRef(e.target.value)}
                              placeholder="Misal: PR-2026-01"
                              className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none focus:border-[#272B30] transition-colors"
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={resDesc}
                            onChange={(e) => setResDesc(e.target.value)}
                            placeholder="Keterangan / peruntukan dana..."
                            className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none focus:border-[#272B30] transition-colors"
                            required
                          />
                          <button
                            type="submit"
                            disabled={saving}
                            className="shrink-0 h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {saving ? "..." : "Ikat Dana"}
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="divide-y divide-[#E5E7EB] rounded-lg border border-[#E5E7EB]">
                      {selectedBudget.reservations.length === 0 ? (
                        <p className="p-4 text-[12.5px] text-[#8A94A0]">
                          Belum ada komitmen/reservasi dana pada pos anggaran ini.
                        </p>
                      ) : (
                        selectedBudget.reservations.map((r) => (
                          <div
                            key={r.id}
                            className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-[12.5px]"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-[#1F2328]">{r.description}</span>
                                <Badge tone={lifecycleTone(r.status)}>{r.status}</Badge>
                                {r.overBudgetEscalation && <Badge tone="red">Over-Budget</Badge>}
                              </div>
                              <div className="mt-1 text-[11.5px] text-[#6B7480]">
                                Total: {rupiah(r.amount)} · Sisa Komitmen: <strong>{rupiah(r.remainingAmount)}</strong> ·
                                Cair/LPJ: {rupiah(r.recognizedAmount)} · Dilepas: {rupiah(r.releasedAmount)}
                              </div>
                            </div>
                            {(r.status === "OPEN" || r.status === "PARTIALLY_RELEASED") && (canMake || canApprove) && (
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettleAmount(String(r.remainingAmount));
                                    setSettleNote("");
                                    setSettleModal({
                                      budgetId: selectedBudget.id,
                                      reservation: r,
                                      action: "RECOGNIZE",
                                    });
                                  }}
                                  className="h-8 rounded-md bg-[#2E5B42] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#244834] transition-colors cursor-pointer"
                                >
                                  Cairkan / LPJ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettleAmount(String(r.remainingAmount));
                                    setSettleNote("");
                                    setSettleModal({
                                      budgetId: selectedBudget.id,
                                      reservation: r,
                                      action: "RELEASE",
                                    });
                                  }}
                                  className="h-8 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11.5px] font-medium text-[#4B525B] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
                                >
                                  Lepas Sisa
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* 2. Adendum Pagu & Storno/Reversal */}
                  <div className="space-y-4 pt-2 border-t border-[#E5E7EB]">
                    {canMake && (
                      <form
                        onSubmit={handleCreateRevision}
                        className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 space-y-2.5"
                      >
                        <h4 className="text-[13px] font-semibold text-[#1F2328]">
                          2. Ajukan Adendum / Revisi Pagu (Maker-Checker)
                        </h4>
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={revType}
                            onChange={(e) => setRevType(e.target.value as "INCREASE" | "DECREASE")}
                            className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                          >
                            <option value="INCREASE">Tambah Pagu (INCREASE)</option>
                            <option value="DECREASE">Kurangi Pagu (DECREASE)</option>
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={revAmount}
                            onChange={(e) => setRevAmount(e.target.value)}
                            placeholder="Nominal (Rp)"
                            className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                            required
                          />
                        </div>
                        <input
                          type="text"
                          value={revReason}
                          onChange={(e) => setRevReason(e.target.value)}
                          placeholder="Alasan adendum pagu (wajib)"
                          className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                          required
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={saving}
                            className="h-8 rounded-lg bg-[#272B30] px-3.5 text-[11.5px] font-medium text-white hover:bg-[#1b1e22] transition-colors cursor-pointer"
                          >
                            Ajukan Adendum
                          </button>
                        </div>
                      </form>
                    )}

                    {(canMake || canApprove) && selectedBudget.realized > 0 && (
                      <form
                        onSubmit={handleReverseActual}
                        className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 space-y-2.5"
                      >
                        <h4 className="text-[13px] font-semibold text-[#1F2328]">
                          3. Reversal / Storno Realisasi (Audit-Safe)
                        </h4>
                        <input
                          type="number"
                          min={1}
                          max={selectedBudget.realized}
                          value={stornoAmount}
                          onChange={(e) => setStornoAmount(e.target.value)}
                          placeholder={`Maksimal ${rupiah(selectedBudget.realized)}`}
                          className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                          required
                        />
                        <input
                          type="text"
                          value={stornoNote}
                          onChange={(e) => setStornoNote(e.target.value)}
                          placeholder="Alasan koreksi / pengembalian dana"
                          className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                          required
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={saving}
                            className="h-8 rounded-lg border border-[#F3C4C0] bg-[#FEF2F2] px-3.5 text-[11.5px] font-medium text-[#B42318] hover:bg-[#FEE4E2] transition-colors cursor-pointer"
                          >
                            Catat Storno / Reversal
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ANTREAN APPROVAL & TRANSFER ANTAR-POS */}
      {tab === "approvals" && (
        <div className="space-y-6">
          {canMake && activeBudgets.length >= 2 && (
            <Card className="p-6">
              <Eyebrow>Realokasi Pagu Antar-Pos</Eyebrow>
              <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
                Ajukan Transfer Pagu (Maker-Checker)
              </h2>
              <form
                onSubmit={handleCreateTransfer}
                className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
              >
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Dari Pos (Asal)
                  </label>
                  <select
                    value={trfFromId}
                    onChange={(e) => setTrfFromId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                    required
                  >
                    <option value="">-- Pilih Pos Asal --</option>
                    {activeBudgets.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (Sisa {rupiah(b.available)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Ke Pos (Tujuan)
                  </label>
                  <select
                    value={trfToId}
                    onChange={(e) => setTrfToId(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                    required
                  >
                    <option value="">-- Pilih Pos Tujuan --</option>
                    {activeBudgets
                      .filter((b) => b.id !== trfFromId)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Nominal Transfer (Rp)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={trfAmount}
                    onChange={(e) => setTrfAmount(e.target.value)}
                    placeholder="50000000"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Alasan Realokasi
                  </label>
                  <input
                    type="text"
                    value={trfReason}
                    onChange={(e) => setTrfReason(e.target.value)}
                    placeholder="Pergeseran prioritas lapangan"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                    required
                  />
                </div>
                <div className="sm:col-span-4 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] cursor-pointer"
                  >
                    Ajukan Transfer Pagu
                  </button>
                </div>
              </form>
            </Card>
          )}

          <Card className="p-6">
            <Eyebrow>Segregation of Duties (Anti-Self-Approval)</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Antrean Persetujuan Anggaran ({pendingApprovals.length})
            </h2>
            <div className="mt-4 divide-y divide-[#E5E7EB]">
              {pendingApprovals.length === 0 ? (
                <p className="py-4 text-[13px] text-[#8A94A0]">
                  Tidak ada pengajuan anggaran yang menunggu persetujuan.
                </p>
              ) : (
                pendingApprovals.map((item) => {
                  const isSelf = !isWildcard && item.requesterId === myUserId;
                  return (
                    <div
                      key={item.key}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge tone="amber">{item.kind}</Badge>
                          <span className="text-[13.5px] font-medium text-[#1F2328]">
                            {item.title}
                          </span>
                        </div>
                        <div className="mt-1 text-[12px] text-[#6B7480]">
                          {item.subtitle} · Pemohon: <strong>{item.requesterName}</strong> · Nominal:{" "}
                          <strong className="text-[#1F2328]">{rupiah(item.amount)}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!canApprove ? (
                          <span className="text-[11.5px] text-[#8A94A0]">
                            Menunggu Penyetuju Keuangan
                          </span>
                        ) : isSelf ? (
                          <span className="text-[11.5px] text-[#B45309]">
                            Anti-Self-Approval: menunggu approver lain
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionNote("");
                                setDecisionModal({
                                  title: `Setujui: ${item.title}`,
                                  subtitle: `Nominal ${rupiah(item.amount)} akan langsung tercatat di Buku Besar Anggaran.`,
                                  endpoint: item.approveEndpoint,
                                  decision: "APPROVED",
                                });
                              }}
                              className="h-8 rounded-md bg-[#2E5B42] px-3 text-[11.5px] font-medium text-white hover:bg-[#244834] cursor-pointer"
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDecisionNote("");
                                setDecisionModal({
                                  title: `Tolak: ${item.title}`,
                                  subtitle: "Wajib sertakan alasan penolakan.",
                                  endpoint: item.approveEndpoint,
                                  decision: "REJECTED",
                                });
                              }}
                              className="h-8 rounded-md border border-[#F3C4C0] bg-[#FEF2F2] px-3 text-[11.5px] font-medium text-[#B42318] cursor-pointer"
                            >
                              Tolak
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
        </div>
      )}

      {/* TAB 3: BUKU BESAR ANGGARAN (IMMUTABLE DELTA LEDGER) */}
      {tab === "ledger" && (
        <Card className="p-6">
          <Eyebrow>Append-Only Audit Trail</Eyebrow>
          <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
            Buku Besar Pergerakan Anggaran (Delta Ledger)
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                  <th className="py-3 pr-3">Waktu</th>
                  <th className="py-3 px-3">Pos Anggaran</th>
                  <th className="py-3 px-3">Tipe</th>
                  <th className="py-3 px-3 text-right">Δ Pagu</th>
                  <th className="py-3 px-3 text-right">Δ Komitmen</th>
                  <th className="py-3 px-3 text-right">Δ Realisasi</th>
                  <th className="py-3 pl-3">Aktor &amp; Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-[12px]">
                {allLedgerEntries.map((e) => (
                  <tr key={e.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-3 pr-3 text-[#6B7480] whitespace-nowrap">
                      {new Date(e.createdAt).toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1F2328]">
                      {e.budgetName}
                      <span className="block text-[10.5px] text-[#8A94A0]">{e.budgetCode}</span>
                    </td>
                    <td className="py-3 px-3">
                      <Badge tone="neutral">{e.entryType}</Badge>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{formatDelta(e.allocatedDelta)}</td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#B45309]">
                      {formatDelta(e.committedDelta)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-[#2E5B42]">
                      {formatDelta(e.actualDelta)}
                    </td>
                    <td className="py-3 pl-3 text-[#4B525B]">
                      <span className="font-medium text-[#1F2328]">{e.actorName}</span> · {e.note}
                    </td>
                  </tr>
                ))}
                {allLedgerEntries.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#8A94A0]">
                      Belum ada transaksi ledger tercatat. Ledger akan otomatis terisi saat pos disetujui atau transaksi dilakukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* MODAL KEPUTUSAN APPROVAL / REJECT */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <Eyebrow>Keputusan Maker-Checker</Eyebrow>
            <h3 className="mt-1 text-[15px] font-semibold text-[#1F2328]">{decisionModal.title}</h3>
            <p className="mt-1 text-[12px] text-[#6B7480]">{decisionModal.subtitle}</p>
            <form onSubmit={handleDecisionSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Catatan Keputusan {decisionModal.decision === "REJECTED" ? "(Wajib)" : "(Opsional)"}
                </label>
                <textarea
                  rows={3}
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder={
                    decisionModal.decision === "REJECTED"
                      ? "Jelaskan alasan penolakan..."
                      : "Catatan persetujuan..."
                  }
                  className="w-full rounded-lg border border-[#E5E7EB] p-2.5 text-[12.5px] outline-none"
                  required={decisionModal.decision === "REJECTED"}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionModal(null)}
                  className="h-9 rounded-lg border border-[#E5E7EB] px-3.5 text-[12px] text-[#4B525B] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`h-9 rounded-lg px-4 text-[12px] font-medium text-white cursor-pointer ${
                    decisionModal.decision === "APPROVED" ? "bg-[#2E5B42]" : "bg-[#B42318]"
                  }`}
                >
                  {saving
                    ? "Memproses..."
                    : decisionModal.decision === "APPROVED"
                    ? "Konfirmasi Setujui"
                    : "Konfirmasi Tolak"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SETTLE RESERVASI (RECOGNIZE / RELEASE) */}
      {settleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xl">
            <Eyebrow>
              {settleModal.action === "RECOGNIZE" ? "Pengakuan Realisasi (LPJ)" : "Pelepasan Sisa Komitmen"}
            </Eyebrow>
            <h3 className="mt-1 text-[15px] font-semibold text-[#1F2328]">
              {settleModal.reservation.description}
            </h3>
            <p className="mt-1 text-[12px] text-[#6B7480]">
              Sisa komitmen aktif:{" "}
              <strong>{rupiah(settleModal.reservation.remainingAmount)}</strong>
            </p>
            <form onSubmit={handleSettleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  max={settleModal.reservation.remainingAmount}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Catatan / Nomor Bukti LPJ
                </label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="Misal: LPJ #012 terverifikasi"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSettleModal(null)}
                  className="h-9 rounded-lg border border-[#E5E7EB] px-3.5 text-[12px] text-[#4B525B] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
