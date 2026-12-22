"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, PageIntro, ProgressBar, rupiah } from "@/components/dashboard/ui";
import { hasPermission } from "@/lib/auth/rbac";

type CampaignTargetRow = {
  id: string;
  level: string;
  metricName: string;
  targetValue: number;
  achievedValue: number;
  unitLabel: string;
};

type CampaignRegionRow = {
  id: string;
  geoCode: string;
  geoName: string;
  allocatedBudget: number;
  status: string;
  unit?: { id: string; name: string } | null;
  coordinator?: { id: string; fullName: string } | null;
};

type CampaignRow = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  status: string;
  startDate: string;
  endDate: string;
  totalBudget: number;
  creator?: { fullName: string } | null;
  regions?: CampaignRegionRow[];
  targets?: CampaignTargetRow[];
  _count?: { activities: number; issues: number; regions: number };
};

type EvidenceRow = {
  id: string;
  fileKey: string;
  mimeType: string;
  caption?: string | null;
};

type ExecutionRow = {
  id: string;
  operatorId: string;
  status: "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED";
  checkInAt: string;
  checkOutAt?: string | null;
  checkInLat?: number | null;
  checkInLng?: number | null;
  summary?: string | null;
  operator?: { id: string; fullName: string } | null;
  evidences?: EvidenceRow[];
};

type ActivityRow = {
  id: string;
  campaignId: string;
  title: string;
  location?: string | null;
  scheduledAt: string;
  status: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  unit?: { name: string } | null;
  picUser?: { fullName: string } | null;
  executions?: ExecutionRow[];
  _count?: { executions: number; issues: number };
};

type IssueRow = {
  id: string;
  campaignId?: string | null;
  title: string;
  description: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  createdAt: string;
  reporter?: { fullName: string } | null;
};

type ApprovalRow = {
  id: string;
  entityType: string;
  entityId: string;
  requesterId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  notes?: string | null;
  decisionNote?: string | null;
  createdAt: string;
  requester?: { id: string; fullName: string } | null;
  approver?: { id: string; fullName: string } | null;
};

type UnitOption = { id: string; code: string; name: string };
type UserOption = { id: string; fullName: string };

const STAGE_META: Array<{ code: string; step: number; label: string; desc: string }> = [
  { code: "CREATION", step: 1, label: "1. Inisiasi", desc: "Pembuatan kerangka awal kampanye" },
  { code: "PLANNING", step: 2, label: "2. Perencanaan", desc: "Penyusunan rencana & pagu anggaran" },
  { code: "CONFIGURED", step: 3, label: "3. Konfigurasi", desc: "Penetapan target & aturan main" },
  { code: "REGIONAL_ASSIGNED", step: 4, label: "4. Penunjukan Wilayah", desc: "Pembagian wilayah & koordinator" },
  { code: "UNIT_ASSIGNED", step: 5, label: "5. Penugasan Posko", desc: "Distribusi tugas ke sub-unit" },
  { code: "TEAM_FORMED", step: 6, label: "6. Pembentukan Tim", desc: "Penempatan personel lapangan" },
  { code: "ACTIVITY_PLANNED", step: 7, label: "7. Jadwal Aktivitas", desc: "Penyusunan agenda kegiatan" },
  { code: "EXECUTION", step: 8, label: "8. Eksekusi Lapangan", desc: "Pelaksanaan & check-in petugas" },
  { code: "REPORTING", step: 9, label: "9. Pelaporan", desc: "Pengumpulan & verifikasi laporan" },
  { code: "MONITORING", step: 10, label: "10. Monitoring", desc: "Pemantauan capaian target" },
  { code: "EVALUATION", step: 11, label: "11. Evaluasi", desc: "Penilaian hasil oleh M&E" },
  { code: "CLOSED", step: 12, label: "12. Ditutup", desc: "Kampanye selesai & diarsipkan" },
];

function getStageInfo(code: string) {
  return (
    STAGE_META.find((s) => s.code === code) || {
      code,
      step: 0,
      label: code,
      desc: "Status kampanye",
    }
  );
}

const PAGE_SIZE = 5;

export default function CampaignManagementPage() {
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRow[]>([]);
  const [unitsList, setUnitsList] = useState<UnitOption[]>([]);
  const [usersList, setUsersList] = useState<UserOption[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [myUserId, setMyUserId] = useState("");
  const [loading, setLoading] = useState(true);

  // List & Pagination State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  // Workspace State
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<"overview" | "regions" | "activities" | "issues">("overview");
  const [isEditingCampaign, setIsEditingCampaign] = useState(false);

  // Form Buat Kampanye
  const [showCreate, setShowCreate] = useState(false);
  const [cCode, setCCode] = useState("");
  const [cName, setCName] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cBudget, setCBudget] = useState("500000000");
  const [cStart, setCStart] = useState("");
  const [cEnd, setCEnd] = useState("");

  // Form Edit Kampanye di Workspace
  const [eName, setEName] = useState("");
  const [eDesc, setEDesc] = useState("");
  const [eBudget, setEBudget] = useState("0");
  const [eStatus, setEStatus] = useState("CREATION");

  // Form Wilayah & Target
  const [showRegForm, setShowRegForm] = useState(false);
  const [rGeoCode, setRGeoCode] = useState("");
  const [rGeoName, setRGeoName] = useState("");
  const [rUnitId, setRUnitId] = useState("");
  const [rCoordId, setRCoordId] = useState("");
  const [rBudget, setRBudget] = useState("100000000");

  const [showTargetForm, setShowTargetForm] = useState(false);
  const [tMetric, setTMetric] = useState("");
  const [tValue, setTValue] = useState("1000");
  const [tLabel, setTLabel] = useState("orang");

  // Form Aktivitas
  const [showActForm, setShowActForm] = useState(false);
  const [aTitle, setATitle] = useState("");
  const [aLocation, setALocation] = useState("");
  const [aSchedule, setASchedule] = useState("");
  const [aUnitId, setAUnitId] = useState("");

  // Check-in / Check-out UI State
  const [checkInTargetId, setCheckInTargetId] = useState<string | null>(null);
  const [checkInNote, setCheckInNote] = useState("");
  const [checkInCoords, setCheckInCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [checkInPhoto, setCheckInPhoto] = useState<File | null>(null);
  const [checkInPreview, setCheckInPreview] = useState<string | null>(null);
  const [checkOutNotes, setCheckOutNotes] = useState<Record<string, string>>({});
  const [checkOutPhotos, setCheckOutPhotos] = useState<Record<string, File | null>>({});
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [activeCheckOutId, setActiveCheckOutId] = useState<string | null>(null);

  // Form Kendala & Approval
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [iTitle, setITitle] = useState("");
  const [iDesc, setIDesc] = useState("");
  const [iSeverity, setISeverity] = useState<IssueRow["severity"]>("MEDIUM");

  const [showApprovalForm, setShowApprovalForm] = useState(false);
  const [apType, setApType] = useState("CAMPAIGN_PLAN");
  const [apNotes, setApNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageCampaign = hasPermission(myPermissions, "campaigns:manage");
  const canUpdateStage = hasPermission(
    myPermissions,
    "campaigns:manage",
    "campaigns:approve_plan",
    "campaigns:close"
  );
  const canManageRegions = hasPermission(myPermissions, "campaign_regions:manage", "campaigns:manage");
  const canManageTargets = hasPermission(myPermissions, "targets:manage", "campaigns:manage");
  const canManageActivities = hasPermission(myPermissions, "activities:manage", "campaigns:manage");
  const canCheckInOnly =
    hasPermission(myPermissions, "executions:create_own") && !canManageActivities;
  const canViewApprovals = hasPermission(
    myPermissions,
    "approvals:read",
    "approvals:create",
    "approvals:decide",
    "campaigns:approve_plan",
    "expenses:approve"
  );
  const canCreateApproval = hasPermission(
    myPermissions,
    "approvals:create",
    "campaigns:manage",
    "expenses:create"
  );
  const canDecideApproval = hasPermission(
    myPermissions,
    "approvals:decide",
    "campaigns:approve_plan",
    "expenses:approve"
  );
  const canCreateIssue = hasPermission(myPermissions, "issues:create", "issues:manage");
  const canManageIssue = hasPermission(myPermissions, "issues:manage", "issues:update");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, cRes, aRes, iRes, apRes, unRes, usRes] = await Promise.all([
        fetch("/api/backend/auth/me"),
        fetch("/api/backend/campaigns"),
        fetch("/api/backend/campaigns/activities"),
        fetch("/api/backend/campaigns/issues"),
        fetch("/api/backend/campaigns/approvals"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/admin/users"),
      ]);

      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.success) {
          if (Array.isArray(meJson.data?.permissions)) setMyPermissions(meJson.data.permissions);
          const uid = meJson.data?.id || meJson.data?.user?.id;
          if (uid) setMyUserId(uid);
        }
      }
      if (cRes.ok) {
        const j = await cRes.json();
        if (j.success && Array.isArray(j.data)) setCampaigns(j.data);
      }
      if (aRes.ok) {
        const j = await aRes.json();
        if (j.success && Array.isArray(j.data)) setActivities(j.data);
      }
      if (iRes.ok) {
        const j = await iRes.json();
        if (j.success && Array.isArray(j.data)) setIssues(j.data);
      }
      if (apRes.ok) {
        const j = await apRes.json();
        if (j.success && Array.isArray(j.data)) setApprovals(j.data);
      }
      if (unRes.ok) {
        const j = await unRes.json();
        if (j.success && Array.isArray(j.data)) setUnitsList(j.data);
      }
      if (usRes.ok) {
        const j = await usRes.json();
        if (j.success && Array.isArray(j.data)) setUsersList(j.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.id === activeCampaignId) || null,
    [campaigns, activeCampaignId]
  );

  function openWorkspace(c: CampaignRow) {
    setActiveCampaignId(c.id);
    setWorkspaceTab("overview");
    setIsEditingCampaign(false);
    setEName(c.name);
    setEDesc(c.description || "");
    setEBudget(String(c.totalBudget || 0));
    setEStatus(c.status);
    setError(null);
    setFeedback(null);
  }

  // Filtering & Pagination
  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q)
      );
    });
  }, [campaigns, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedCampaigns = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredCampaigns.slice(start, start + PAGE_SIZE);
  }, [filteredCampaigns, currentPage]);

  // Workspace Scoped Data
  const wsActivities = useMemo(
    () => activities.filter((a) => a.campaignId === activeCampaignId),
    [activities, activeCampaignId]
  );
  const wsIssues = useMemo(
    () => issues.filter((i) => !i.campaignId || i.campaignId === activeCampaignId),
    [issues, activeCampaignId]
  );
  const wsApprovals = useMemo(
    () => approvals.filter((ap) => ap.entityId === activeCampaignId || ap.entityType.startsWith("CAMPAIGN")),
    [approvals, activeCampaignId]
  );

  // Handlers
  async function handleCreateCampaign(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/backend/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cCode.trim(),
          name: cName.trim(),
          description: cDesc.trim() || null,
          totalBudget: Number(cBudget) || 0,
          startDate: new Date(cStart || Date.now()).toISOString(),
          endDate: new Date(cEnd || Date.now() + 86400000 * 30).toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal membuat kampanye.");
        return;
      }
      setFeedback(`Kampanye "${cName.trim()}" berhasil dibuat.`);
      setCCode("");
      setCName("");
      setCDesc("");
      setShowCreate(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveCampaignEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/campaigns/${activeCampaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: eName.trim(),
          description: eDesc.trim() || null,
          totalBudget: Number(eBudget) || 0,
          status: eStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal memperbarui kampanye.");
        return;
      }
      setFeedback("Perubahan kampanye berhasil disimpan.");
      setIsEditingCampaign(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRegion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/campaigns/${activeCampaign.id}/regions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          geoCode: rGeoCode.trim(),
          geoName: rGeoName.trim(),
          unitId: rUnitId || null,
          coordinatorId: rCoordId || null,
          allocatedBudget: Number(rBudget) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal menambah wilayah kampanye.");
        return;
      }
      setFeedback(`Wilayah "${rGeoName.trim()}" berhasil ditambahkan.`);
      setRGeoCode("");
      setRGeoName("");
      setShowRegForm(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddTarget(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/campaigns/${activeCampaign.id}/targets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          level: "CAMPAIGN",
          metricName: tMetric.trim(),
          targetValue: Math.max(1, Number(tValue) || 1),
          unitLabel: tLabel.trim() || "orang",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal menambah target kampanye.");
        return;
      }
      setFeedback(`Target "${tMetric.trim()}" berhasil ditambahkan.`);
      setTMetric("");
      setShowTargetForm(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleAddActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/campaigns/${activeCampaign.id}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: aTitle.trim(),
          location: aLocation.trim() || null,
          scheduledAt: new Date(aSchedule || Date.now() + 86400000).toISOString(),
          unitId: aUnitId || null,
          status: "DRAFT",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal membuat aktivitas.");
        return;
      }
      setFeedback(`Aktivitas "${aTitle.trim()}" berhasil dibuat.`);
      setATitle("");
      setALocation("");
      setShowActForm(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleActivityStatus(activityId: string, status: ActivityRow["status"]) {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/backend/campaigns/activities/${activityId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal mengubah status aktivitas.");
      return;
    }
    setFeedback(`Status aktivitas diubah menjadi ${status}.`);
    await loadAll();
  }

  function handleCaptureGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Browser tidak mendukung fitur GPS.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCheckInCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setFeedback("Koordinat GPS berhasil diambil.");
      },
      () => {
        setError("Izin lokasi ditolak atau GPS tidak tersedia (check-in tetap bisa dilanjutkan tanpa GPS).");
      },
      { timeout: 6000 }
    );
  }

  function handleSelectCheckInPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setCheckInPhoto(file);
    if (checkInPreview) URL.revokeObjectURL(checkInPreview);
    setCheckInPreview(file ? URL.createObjectURL(file) : null);
  }

  async function handleOpenEvidence(fileKey: string) {
    const res = await fetch(`/api/backend/reports/presign-download?key=${encodeURIComponent(fileKey)}`);
    const json = await res.json();
    if (res.ok && json.success && json.data?.url) {
      window.open(json.data.url, "_blank", "noopener,noreferrer");
    } else {
      setError(json.message || "Gagal membuka foto bukti.");
    }
  }

  async function handleCheckIn(activityId: string) {
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const evidences: Array<{ fileKey: string; mimeType: string; caption?: string }> = [];
      if (checkInPhoto) {
        const formData = new FormData();
        formData.append("file", checkInPhoto);
        const upRes = await fetch("/api/backend/reports/upload", {
          method: "POST",
          body: formData,
        });
        const upJson = await upRes.json();
        if (!upRes.ok || !upJson.success || !upJson.data?.key) {
          setError(upJson.message || "Gagal mengunggah foto check-in.");
          return;
        }
        evidences.push({
          fileKey: upJson.data.key,
          mimeType: checkInPhoto.type || "image/jpeg",
          caption: "Foto Check-in Lapangan",
        });
      }

      const res = await fetch(`/api/backend/campaigns/activities/${activityId}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkInLat: checkInCoords?.lat ?? null,
          checkInLng: checkInCoords?.lng ?? null,
          summary: checkInNote.trim() || "Mulai pelaksanaan aktivitas lapangan",
          evidences,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal check-in.");
        return;
      }
      setFeedback("Check-in & foto bukti berhasil dicatat! Klik Check-out jika tugas sudah selesai.");
      setCheckInTargetId(null);
      setCheckInNote("");
      setCheckInCoords(null);
      if (checkInPreview) URL.revokeObjectURL(checkInPreview);
      setCheckInPhoto(null);
      setCheckInPreview(null);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleCheckOut(executionId: string) {
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const evidences: Array<{ fileKey: string; mimeType: string; caption?: string }> = [];
      const photo = checkOutPhotos[executionId];
      if (photo) {
        const formData = new FormData();
        formData.append("file", photo);
        const upRes = await fetch("/api/backend/reports/upload", {
          method: "POST",
          body: formData,
        });
        const upJson = await upRes.json();
        if (!upRes.ok || !upJson.success || !upJson.data?.key) {
          setError(upJson.message || "Gagal mengunggah foto check-out.");
          return;
        }
        evidences.push({
          fileKey: upJson.data.key,
          mimeType: photo.type || "image/jpeg",
          caption: "Foto Check-out Lapangan",
        });
      }

      const note = (checkOutNotes[executionId] || "").trim();
      const res = await fetch(`/api/backend/campaigns/executions/${executionId}/check-out`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          summary: note.length >= 3 ? note : "Selesai pelaksanaan aktivitas lapangan",
          evidences,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal check-out.");
        return;
      }
      setFeedback("Check-out & foto bukti berhasil dicatat!");
      setCheckOutNotes((prev) => {
        const next = { ...prev };
        delete next[executionId];
        return next;
      });
      setCheckOutPhotos((prev) => {
        const next = { ...prev };
        delete next[executionId];
        return next;
      });
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/backend/campaigns/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId: activeCampaign.id,
          title: iTitle.trim(),
          description: iDesc.trim(),
          severity: iSeverity,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal melaporkan kendala.");
        return;
      }
      setFeedback("Kendala lapangan berhasil dilaporkan.");
      setITitle("");
      setIDesc("");
      setShowIssueForm(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleIssueStatus(issueId: string, status: IssueRow["status"]) {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/backend/campaigns/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui kendala.");
      return;
    }
    setFeedback(`Status kendala diperbarui menjadi ${status}.`);
    await loadAll();
  }

  async function handleCreateApproval(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign) return;
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/backend/campaigns/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: apType,
          entityId: activeCampaign.id,
          notes: apNotes.trim() || "Permintaan persetujuan kampanye",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal mengajukan persetujuan.");
        return;
      }
      setFeedback("Pengajuan persetujuan berhasil dikirim ke Approver.");
      setApNotes("");
      setShowApprovalForm(false);
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleDecideApproval(id: string, decision: "APPROVED" | "REJECTED") {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/backend/campaigns/approvals/${id}/decide`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memproses persetujuan.");
      return;
    }
    setFeedback(`Pengajuan ditandai ${decision}.`);
    await loadAll();
  }

  // =========================================================================
  // VIEW 2: WORKSPACE KAMPANYE (DETAIL, EDIT & MONITORING)
  // =========================================================================
  if (activeCampaign) {
    const stage = getStageInfo(activeCampaign.status);
    const regions = activeCampaign.regions || [];
    const targets = activeCampaign.targets || [];

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveCampaignId(null)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-[12.5px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
          >
            <span>← Kembali ke Daftar Kampanye</span>
          </button>

          {canUpdateStage && (
            <button
              type="button"
              onClick={() => setIsEditingCampaign((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-4 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
            >
              <span>{isEditingCampaign ? "Tutup Edit" : "Edit Kampanye & Tahap"}</span>
            </button>
          )}
        </div>

        {(error || feedback) && (
          <div className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-[12.5px]">
            {error && <p className="text-[#B42318]">{error}</p>}
            {feedback && <p className="text-[#2E5B42]">{feedback}</p>}
          </div>
        )}

        {/* Header Workspace */}
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono text-[11.5px] font-semibold text-[#6B7480]">
                  {activeCampaign.code}
                </span>
                <Badge tone={activeCampaign.status === "EXECUTION" ? "green" : "slate"}>
                  {stage.label}
                </Badge>
              </div>
              <h1 className="mt-1.5 text-[20px] font-semibold text-[#1F2328]">
                {activeCampaign.name}
              </h1>
              <p className="mt-1 text-[13px] text-[#6B7480]">
                {activeCampaign.description || stage.desc}
              </p>
            </div>
            <div className="text-right text-[12.5px] text-[#4B525B] space-y-1">
              <div>
                Pagu: <span className="font-semibold text-[#1F2328]">{rupiah(activeCampaign.totalBudget)}</span>
              </div>
              <div className="text-[11.5px] text-[#8A94A0]">
                Periode: {new Date(activeCampaign.startDate).toLocaleDateString("id-ID")} –{" "}
                {new Date(activeCampaign.endDate).toLocaleDateString("id-ID")}
              </div>
            </div>
          </div>

          {isEditingCampaign && canUpdateStage && (
            <form
              onSubmit={handleSaveCampaignEdit}
              className="mt-5 pt-5 border-t border-[#E5E7EB] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Nama Kampanye
                </label>
                <input
                  type="text"
                  value={eName}
                  onChange={(e) => setEName(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Pagu Anggaran (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={eBudget}
                  onChange={(e) => setEBudget(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Tahap Kampanye (1–12)
                </label>
                <select
                  value={eStatus}
                  onChange={(e) => setEStatus(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {STAGE_META.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Deskripsi Kampanye
                </label>
                <input
                  type="text"
                  value={eDesc}
                  onChange={(e) => setEDesc(e.target.value)}
                  placeholder="Ringkasan tujuan & ruang lingkup kampanye"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full h-9 rounded-lg bg-[#272B30] text-white text-[12px] font-semibold hover:bg-[#1b1e22] cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          )}
        </Card>

        {/* Tab Navigasi Workspace */}
        <div className="flex flex-wrap gap-2 border-b border-[#E5E7EB] pb-3">
          {[
            { key: "overview", label: "Ringkasan & 12 Tahap" },
            { key: "regions", label: `Wilayah (${regions.length}) & Target (${targets.length})` },
            { key: "activities", label: `Aktivitas Lapangan (${wsActivities.length})` },
            {
              key: "issues",
              label: canViewApprovals
                ? `Kendala (${wsIssues.length}) & Approval (${wsApprovals.length})`
                : `Kendala Lapangan (${wsIssues.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setWorkspaceTab(tab.key as typeof workspaceTab)}
              className={`h-9 rounded-lg px-4 text-[12.5px] font-medium transition-colors cursor-pointer ${
                workspaceTab === tab.key
                  ? "bg-[#272B30] text-white"
                  : "bg-white border border-[#E5E7EB] text-[#4B525B] hover:bg-[#F4F5F7]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: RINGKASAN & 12 TAHAP */}
        {workspaceTab === "overview" && (
          <div className="space-y-4">
            <Card className="p-6">
              <Eyebrow>Peta Progres Siklus Kampanye</Eyebrow>
              <h2 className="mt-1 text-[15px] font-semibold text-[#1F2328]">
                Posisi Saat Ini: {stage.label} ({stage.step}/12)
              </h2>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {STAGE_META.map((s) => {
                  const isCurrent = s.code === activeCampaign.status;
                  const isPassed = stage.step > s.step;
                  return (
                    <div
                      key={s.code}
                      className={`rounded-lg border p-2.5 text-[11.5px] ${
                        isCurrent
                          ? "border-[#272B30] bg-[#272B30] text-white"
                          : isPassed
                          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                          : "border-[#E5E7EB] bg-[#FAFAFB] text-[#6B7480]"
                      }`}
                    >
                      <div className="font-semibold">{s.label}</div>
                      <div className={`mt-0.5 text-[10.5px] ${isCurrent ? "text-[#CBD5E1]" : "opacity-80"}`}>
                        {s.desc}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-6">
              <Eyebrow>Capaian Target Kampanye</Eyebrow>
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {targets.length === 0 ? (
                  <p className="text-[13px] text-[#8A94A0]">
                    Belum ada target. Tambahkan di tab Wilayah &amp; Target.
                  </p>
                ) : (
                  targets.map((t) => {
                    const pct =
                      t.targetValue > 0
                        ? Math.min(100, Math.round((t.achievedValue / t.targetValue) * 100))
                        : 0;
                    return (
                      <div key={t.id} className="rounded-lg border border-[#E5E7EB] p-4">
                        <div className="flex justify-between text-[13px]">
                          <span className="font-medium text-[#1F2328]">{t.metricName}</span>
                          <span className="font-semibold tabular-nums text-[#1F2328]">{pct}%</span>
                        </div>
                        <ProgressBar value={pct} className="mt-2" />
                        <p className="mt-1.5 text-[11.5px] text-[#6B7480]">
                          Tercapai {t.achievedValue.toLocaleString("id-ID")} dari{" "}
                          {t.targetValue.toLocaleString("id-ID")} {t.unitLabel} ({t.level})
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </div>
        )}

        {/* TAB 2: WILAYAH & TARGET */}
        {workspaceTab === "regions" && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card className="p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Eyebrow>Pembagian Wilayah</Eyebrow>
                  <h2 className="mt-1 text-[15px] font-semibold text-[#1F2328]">Wilayah Kampanye</h2>
                </div>
                {canManageRegions && (
                  <button
                    type="button"
                    onClick={() => setShowRegForm((v) => !v)}
                    className="h-8 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white cursor-pointer"
                  >
                    {showRegForm ? "Tutup" : "+ Tambah Wilayah"}
                  </button>
                )}
              </div>

              {showRegForm && canManageRegions && (
                <form
                  onSubmit={handleAddRegion}
                  className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <input
                    type="text"
                    value={rGeoCode}
                    onChange={(e) => setRGeoCode(e.target.value)}
                    placeholder="Kode Wilayah (mis. 33)"
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={rGeoName}
                    onChange={(e) => setRGeoName(e.target.value)}
                    placeholder="Nama Wilayah (mis. Jawa Tengah)"
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <select
                    value={rUnitId}
                    onChange={(e) => setRUnitId(e.target.value)}
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                  >
                    <option value="">-- Pilih Unit/Posko --</option>
                    {unitsList.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                  <select
                    value={rCoordId}
                    onChange={(e) => setRCoordId(e.target.value)}
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                  >
                    <option value="">-- Pilih Koordinator --</option>
                    {usersList.map((u) => (
                      <option key={u.id} value={u.id}>{u.fullName}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={rBudget}
                    onChange={(e) => setRBudget(e.target.value)}
                    placeholder="Alokasi Pagu (Rp)"
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg bg-[#272B30] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Simpan Wilayah
                  </button>
                </form>
              )}

              <div className="mt-4 overflow-x-auto">
                {regions.length === 0 ? (
                  <p className="py-3 text-[13px] text-[#8A94A0]">Belum ada wilayah ditugaskan.</p>
                ) : (
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8A94A0]">
                        <th className="py-2 pr-3">Wilayah</th>
                        <th className="py-2 px-2">Unit / Koord</th>
                        <th className="py-2 px-2 text-right">Pagu</th>
                        <th className="py-2 pl-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {regions.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 pr-3 font-medium text-[#1F2328]">
                            <span className="font-mono text-[11px] text-[#6B7480] mr-1.5">{r.geoCode}</span>
                            {r.geoName}
                          </td>
                          <td className="py-2.5 px-2 text-[#6B7480]">
                            {r.unit?.name || "-"} · {r.coordinator?.fullName || "-"}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-[#1F2328]">
                            {rupiah(r.allocatedBudget)}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <Badge tone="green">{r.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </Card>

            {canViewApprovals && (
              <Card className="p-6">
                <div className="flex items-center justify-between gap-3">
                <div>
                  <Eyebrow>Indikator Kinerja</Eyebrow>
                  <h2 className="mt-1 text-[15px] font-semibold text-[#1F2328]">Target Kampanye</h2>
                </div>
                {canManageTargets && (
                  <button
                    type="button"
                    onClick={() => setShowTargetForm((v) => !v)}
                    className="h-8 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white cursor-pointer"
                  >
                    {showTargetForm ? "Tutup" : "+ Tambah Target"}
                  </button>
                )}
              </div>

              {showTargetForm && canManageTargets && (
                <form
                  onSubmit={handleAddTarget}
                  className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                >
                  <input
                    type="text"
                    value={tMetric}
                    onChange={(e) => setTMetric(e.target.value)}
                    placeholder="Nama Metrik (mis. Kunjungan Rumah)"
                    className="sm:col-span-3 h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    value={tValue}
                    onChange={(e) => setTValue(e.target.value)}
                    placeholder="Target Angka"
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={tLabel}
                    onChange={(e) => setTLabel(e.target.value)}
                    placeholder="Satuan (orang/kk)"
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg bg-[#272B30] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Simpan Target
                  </button>
                </form>
              )}

              <div className="mt-4 space-y-3">
                {targets.length === 0 ? (
                  <p className="py-3 text-[13px] text-[#8A94A0]">Belum ada target kampanye.</p>
                ) : (
                  targets.map((t) => {
                    const pct =
                      t.targetValue > 0
                        ? Math.min(100, Math.round((t.achievedValue / t.targetValue) * 100))
                        : 0;
                    return (
                      <div key={t.id} className="rounded-lg border border-[#E5E7EB] p-3">
                        <div className="flex justify-between text-[12.5px]">
                          <span className="font-medium text-[#1F2328]">{t.metricName}</span>
                          <span className="text-[#4B525B] tabular-nums">
                            {t.achievedValue.toLocaleString("id-ID")} /{" "}
                            {t.targetValue.toLocaleString("id-ID")} {t.unitLabel}
                          </span>
                        </div>
                        <ProgressBar value={pct} className="mt-1.5" />
                      </div>
                    );
                  })
                )}
              </div>
              </Card>
            )}
          </div>
        )}

        {/* TAB 3: AKTIVITAS LAPANGAN */}
        {workspaceTab === "activities" && (
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Eyebrow>Rencana &amp; Eksekusi Lapangan</Eyebrow>
                <h2 className="mt-1 text-[15px] font-semibold text-[#1F2328]">
                  Daftar Aktivitas Kampanye Ini
                </h2>
              </div>
              {canManageActivities && (
                <button
                  type="button"
                  onClick={() => setShowActForm((v) => !v)}
                  className="h-9 rounded-lg bg-[#272B30] px-3.5 text-[12px] font-semibold text-white cursor-pointer"
                >
                  {showActForm ? "Tutup" : "+ Buat Aktivitas"}
                </button>
              )}
            </div>

            {showActForm && canManageActivities && (
              <form
                onSubmit={handleAddActivity}
                className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
              >
                <input
                  type="text"
                  value={aTitle}
                  onChange={(e) => setATitle(e.target.value)}
                  placeholder="Judul Aktivitas Lapangan"
                  className="sm:col-span-2 h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                  required
                />
                <input
                  type="text"
                  value={aLocation}
                  onChange={(e) => setALocation(e.target.value)}
                  placeholder="Lokasi / Kecamatan"
                  className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                />
                <input
                  type="datetime-local"
                  value={aSchedule}
                  onChange={(e) => setASchedule(e.target.value)}
                  className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                />
                <select
                  value={aUnitId}
                  onChange={(e) => setAUnitId(e.target.value)}
                  className="sm:col-span-2 h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  <option value="">-- Pilih Unit Pelaksana --</option>
                  {unitsList.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="sm:col-span-2 h-9 rounded-lg bg-[#272B30] text-white text-[12px] font-semibold cursor-pointer"
                >
                  Simpan Aktivitas
                </button>
              </form>
            )}

            <div className="mt-5 overflow-x-auto">
              {wsActivities.length === 0 ? (
                <p className="py-4 text-[13px] text-[#8A94A0]">
                  Belum ada aktivitas pada kampanye ini.
                </p>
              ) : (
                <table className="w-full text-left border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                      <th className="py-2.5 pr-4">Aktivitas</th>
                      <th className="py-2.5 px-3">Lokasi &amp; Jadwal</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Sesi</th>
                      <th className="py-2.5 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                    {wsActivities.map((act) => {
                      const execs = act.executions || [];
                      const myActiveExec = execs.find(
                        (ex) => ex.operatorId === myUserId && ex.status === "CHECKED_IN"
                      );
                      const isOpeningCheckIn = checkInTargetId === act.id;
                      const isOpeningCheckOut = activeCheckOutId === act.id;
                      const isExpanded = expandedActivityId === act.id;

                      return (
                        <React.Fragment key={act.id}>
                          <tr className="hover:bg-[#FAFAFB]">
                            <td className="py-3.5 pr-4 font-medium text-[#1F2328]">
                              {act.title}
                            </td>
                            <td className="py-3.5 px-3 text-[12px] text-[#6B7480]">
                              <div>{act.location || act.unit?.name || "Lokasi Lapangan"}</div>
                              <div className="text-[11px] text-[#8A94A0]">
                                {new Date(act.scheduledAt).toLocaleString("id-ID")}
                              </div>
                            </td>
                            <td className="py-3.5 px-3">
                              {canManageActivities ? (
                                <select
                                  aria-label={`Status aktivitas ${act.title}`}
                                  value={act.status}
                                  onChange={(e) =>
                                    handleActivityStatus(act.id, e.target.value as ActivityRow["status"])
                                  }
                                  className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[11.5px] outline-none"
                                >
                                  <option value="DRAFT">DRAFT</option>
                                  <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                                  <option value="APPROVED">APPROVED (Siap Check-in)</option>
                                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                                  <option value="COMPLETED">COMPLETED</option>
                                </select>
                              ) : (
                                <Badge tone={act.status === "APPROVED" || act.status === "COMPLETED" ? "green" : "amber"}>
                                  {act.status}
                                </Badge>
                              )}
                            </td>
                            <td className="py-3.5 px-3 text-[12px] text-[#4B525B] tabular-nums">
                              {act._count?.executions || execs.length} sesi
                            </td>
                            <td className="py-3.5 pl-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                {canCheckInOnly && act.status === "APPROVED" && !myActiveExec && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveCheckOutId(null);
                                      setCheckInTargetId(isOpeningCheckIn ? null : act.id);
                                    }}
                                    className="h-8 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white cursor-pointer"
                                  >
                                    {isOpeningCheckIn ? "Tutup" : "Check-in"}
                                  </button>
                                )}
                                {canCheckInOnly && myActiveExec && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCheckInTargetId(null);
                                      setActiveCheckOutId(isOpeningCheckOut ? null : act.id);
                                    }}
                                    className="h-8 rounded-lg bg-[#16A34A] px-3 text-[11.5px] font-semibold text-white cursor-pointer"
                                  >
                                    {isOpeningCheckOut ? "Tutup" : "Check-out"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setExpandedActivityId(isExpanded ? null : act.id)}
                                  className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11.5px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                                >
                                  {isExpanded ? "Sembunyikan" : `Detail (${execs.length})`}
                                </button>
                              </div>
                            </td>
                          </tr>

                          {(isOpeningCheckIn || isOpeningCheckOut || isExpanded) && (
                            <tr>
                              <td colSpan={5} className="bg-[#FAFAFB] px-4 py-3.5 space-y-3">
                                {/* Form Check-in (tersembunyi sampai tombol Check-in ditekan) */}
                                {canCheckInOnly && isOpeningCheckIn && !myActiveExec && (
                                  <div className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 space-y-3">
                                    <div className="text-[12px] font-semibold text-[#1F2328]">
                                      Check-in Lapangan + Foto Bukti
                                    </div>
                                    <div className="flex flex-wrap gap-2 items-center">
                                      <input
                                        type="text"
                                        value={checkInNote}
                                        onChange={(e) => setCheckInNote(e.target.value)}
                                        placeholder="Catatan kondisi awal di lokasi (opsional)"
                                        className="flex-1 min-w-[200px] h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                                      />
                                      <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer">
                                        <span>{checkInPhoto ? "Ganti Foto" : "Ambil / Pilih Foto"}</span>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp"
                                          capture="environment"
                                          onChange={handleSelectCheckInPhoto}
                                          className="hidden"
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        onClick={handleCaptureGps}
                                        className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                                      >
                                        {checkInCoords
                                          ? `GPS: ${checkInCoords.lat}, ${checkInCoords.lng}`
                                          : "Ambil GPS"}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleCheckIn(act.id)}
                                        className="h-9 rounded-lg bg-[#16A34A] px-4 text-[12px] font-semibold text-white hover:bg-[#15803D] cursor-pointer"
                                      >
                                        {saving ? "Mengunggah..." : "Konfirmasi Check-in"}
                                      </button>
                                    </div>
                                    {checkInPreview && (
                                      <div className="flex items-center gap-3 pt-1">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={checkInPreview}
                                          alt="Pratinjau foto check-in"
                                          className="h-14 w-14 rounded-lg object-cover border border-[#E5E7EB]"
                                        />
                                        <span className="text-[11.5px] text-[#4B525B]">
                                          {checkInPhoto?.name}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Panel Check-out (tersembunyi sampai tombol Check-out ditekan) */}
                                {canCheckInOnly && isOpeningCheckOut && myActiveExec && (
                                  <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#166534]">
                                      <span className="font-semibold">
                                        Sesi Aktif · Check-in pukul{" "}
                                        {new Date(myActiveExec.checkInAt).toLocaleTimeString("id-ID", {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap gap-2 items-center">
                                      <input
                                        type="text"
                                        value={checkOutNotes[myActiveExec.id] || ""}
                                        onChange={(e) =>
                                          setCheckOutNotes((prev) => ({
                                            ...prev,
                                            [myActiveExec.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Ringkasan hasil pelaksanaan sebelum check-out..."
                                        className="flex-1 min-w-[200px] h-9 rounded-lg border border-[#BBF7D0] bg-white px-3 text-[12.5px] outline-none"
                                      />
                                      <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-white px-3 text-[12px] font-medium text-[#166534] hover:bg-[#DCFCE7] cursor-pointer">
                                        <span>
                                          {checkOutPhotos[myActiveExec.id]
                                            ? `Foto: ${checkOutPhotos[myActiveExec.id]!.name.slice(0, 14)}...`
                                            : "Ambil / Pilih Foto"}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp"
                                          capture="environment"
                                          onChange={(e) => {
                                            const f = e.target.files?.[0] || null;
                                            setCheckOutPhotos((prev) => ({ ...prev, [myActiveExec.id]: f }));
                                          }}
                                          className="hidden"
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() => handleCheckOut(myActiveExec.id)}
                                        className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
                                      >
                                        {saving ? "Menyimpan..." : "Check-out & Selesaikan"}
                                      </button>
                                    </div>
                                  </div>
                                )}

                                {/* Riwayat Check-in / Check-out (tersembunyi sampai tombol Detail ditekan) */}
                                {isExpanded && (
                                  <div className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 space-y-2">
                                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8A94A0]">
                                      Riwayat Check-in / Check-out ({execs.length})
                                    </div>
                                    {execs.length === 0 ? (
                                      <p className="text-[12px] text-[#8A94A0]">Belum ada sesi check-in.</p>
                                    ) : (
                                      execs.map((ex) => (
                                        <div
                                          key={ex.id}
                                          className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#4B525B] py-1 border-t border-[#F1F5F9] first:border-t-0"
                                        >
                                          <div>
                                            <span className="font-medium text-[#1F2328]">
                                              {ex.operator?.fullName || "Petugas"}
                                            </span>{" "}
                                            · Masuk{" "}
                                            {new Date(ex.checkInAt).toLocaleTimeString("id-ID", {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            })}
                                            {ex.checkOutAt
                                              ? ` → Keluar ${new Date(ex.checkOutAt).toLocaleTimeString("id-ID", {
                                                  hour: "2-digit",
                                                  minute: "2-digit",
                                                })}`
                                              : " (Masih di lokasi)"}
                                            {ex.summary ? ` · "${ex.summary}"` : ""}
                                          </div>
                                          <div className="flex items-center gap-2">
                                            {ex.evidences && ex.evidences.length > 0 && (
                                              <button
                                                type="button"
                                                onClick={() => handleOpenEvidence(ex.evidences![0].fileKey)}
                                                className="h-6 rounded border border-[#E5E7EB] bg-white px-2 text-[11px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                                              >
                                                Lihat Foto
                                              </button>
                                            )}
                                            <Badge tone={ex.status === "CHECKED_OUT" ? "green" : "amber"}>
                                              {ex.status}
                                            </Badge>
                                          </div>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </Card>
        )}

        {/* TAB 4: KENDALA & PERSETUJUAN MAKER-CHECKER */}
        {workspaceTab === "issues" && (
          <div className={`grid grid-cols-1 ${canViewApprovals ? "xl:grid-cols-2" : ""} gap-4`}>
            <Card className="p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Eyebrow>Laporan Kendala</Eyebrow>
                  <h2 className="mt-1 text-[15px] font-semibold text-[#1F2328]">
                    Kendala Operasional
                  </h2>
                </div>
                {canCreateIssue && (
                  <button
                    type="button"
                    onClick={() => setShowIssueForm((v) => !v)}
                    className="h-8 rounded-lg bg-[#64748B] px-3 text-[11.5px] font-semibold text-white cursor-pointer"
                  >
                    {showIssueForm ? "Tutup" : "+ Lapor Kendala"}
                  </button>
                )}
              </div>

              {showIssueForm && canCreateIssue && (
                <form
                  onSubmit={handleCreateIssue}
                  className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 space-y-2.5"
                >
                  <input
                    type="text"
                    value={iTitle}
                    onChange={(e) => setITitle(e.target.value)}
                    placeholder="Judul kendala"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <input
                    type="text"
                    value={iDesc}
                    onChange={(e) => setIDesc(e.target.value)}
                    placeholder="Deskripsi singkat kendala"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <div className="flex gap-2">
                    <select
                      value={iSeverity}
                      onChange={(e) => setISeverity(e.target.value as IssueRow["severity"])}
                      className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                    >
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="CRITICAL">CRITICAL</option>
                    </select>
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 h-9 rounded-lg bg-[#272B30] text-white text-[12px] font-semibold cursor-pointer"
                    >
                      Kirim Kendala
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-4 divide-y divide-[#E5E7EB]">
                {wsIssues.length === 0 ? (
                  <p className="py-3 text-[13px] text-[#8A94A0]">Tidak ada kendala tercatat.</p>
                ) : (
                  wsIssues.map((iss) => (
                    <div key={iss.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[13px] font-medium text-[#1F2328]">{iss.title}</div>
                        <div className="text-[11.5px] text-[#6B7480]">
                          {iss.description} · Pelapor: {iss.reporter?.fullName || "-"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone="amber">{iss.severity}</Badge>
                        {canManageIssue ? (
                          <select
                            aria-label={`Status kendala ${iss.title}`}
                            value={iss.status}
                            onChange={(e) =>
                              handleIssueStatus(iss.id, e.target.value as IssueRow["status"])
                            }
                            className="h-7 rounded border border-[#E5E7EB] bg-white px-2 text-[11px]"
                          >
                            <option value="OPEN">OPEN</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="RESOLVED">RESOLVED</option>
                            <option value="CLOSED">CLOSED</option>
                          </select>
                        ) : (
                          <Badge tone={iss.status === "RESOLVED" ? "green" : "slate"}>{iss.status}</Badge>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {canViewApprovals && (
              <Card className="p-6">
                <div className="flex items-center justify-between gap-3">
                <div>
                  <Eyebrow>Segregation of Duties (Anti-Self-Approval)</Eyebrow>
                  <h2 className="mt-1 text-[15px] font-semibold text-[#1F2328]">
                    Persetujuan Maker-Checker
                  </h2>
                </div>
                {canCreateApproval && (
                  <button
                    type="button"
                    onClick={() => setShowApprovalForm((v) => !v)}
                    className="h-8 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white cursor-pointer"
                  >
                    {showApprovalForm ? "Tutup" : "+ Ajukan Persetujuan"}
                  </button>
                )}
              </div>

              {showApprovalForm && canCreateApproval && (
                <form
                  onSubmit={handleCreateApproval}
                  className="mt-4 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 space-y-2.5"
                >
                  <select
                    value={apType}
                    onChange={(e) => setApType(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                  >
                    <option value="CAMPAIGN_PLAN">Persetujuan Rencana Kampanye</option>
                    <option value="CAMPAIGN_BUDGET_ADDENDUM">Adendum Pagu Anggaran</option>
                    <option value="CAMPAIGN_CLOSURE">Penutupan Kampanye (CLOSED)</option>
                  </select>
                  <input
                    type="text"
                    value={apNotes}
                    onChange={(e) => setApNotes(e.target.value)}
                    placeholder="Alasan / catatan pengajuan untuk Director atau Finance Approver"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full h-9 rounded-lg bg-[#272B30] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Kirim Pengajuan
                  </button>
                </form>
              )}

              <div className="mt-4 divide-y divide-[#E5E7EB]">
                {wsApprovals.length === 0 ? (
                  <p className="py-3 text-[13px] text-[#8A94A0]">Belum ada pengajuan persetujuan.</p>
                ) : (
                  wsApprovals.map((ap) => {
                    const isSelf = ap.requesterId === myUserId;
                    return (
                      <div key={ap.id} className="py-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[13px] font-medium text-[#1F2328]">{ap.entityType}</div>
                            <div className="text-[11.5px] text-[#6B7480]">
                              {ap.notes || "-"} · Pemohon: {ap.requester?.fullName || "-"}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge
                              tone={
                                ap.status === "APPROVED"
                                  ? "green"
                                  : ap.status === "REJECTED"
                                  ? "amber"
                                  : "slate"
                              }
                            >
                              {ap.status}
                            </Badge>
                            {canDecideApproval && ap.status === "PENDING" && !isSelf && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleDecideApproval(ap.id, "APPROVED")}
                                  className="h-7 rounded bg-[#E8F1EC] px-2.5 text-[11px] font-semibold text-[#2E5B42] cursor-pointer"
                                >
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDecideApproval(ap.id, "REJECTED")}
                                  className="h-7 rounded bg-[#FEF3C7] px-2.5 text-[11px] font-semibold text-[#92400E] cursor-pointer"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {ap.status === "PENDING" && isSelf && (
                          <p className="text-[11px] text-[#92400E]">
                            Menunggu persetujuan pihak lain (Anti-Self-Approval: pemohon tidak boleh menyetujui pengajuannya sendiri).
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              </Card>
            )}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: DAFTAR TABEL KAMPANYE + PAGINATION
  // =========================================================================
  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Manajemen Kampanye V3 · MySQL"
        title="Daftar Kampanye & Workspace Operasional"
        note="Pilih salah satu kampanye di tabel bawah lalu tekan 'Buka Workspace' untuk memantau progres 12 tahap, mengedit detail, serta mengelola wilayah, target, aktivitas, dan persetujuan."
      />

      {(error || feedback) && (
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-[12.5px]">
          {error && <p className="text-[#B42318]">{error}</p>}
          {feedback && <p className="text-[#2E5B42]">{feedback}</p>}
        </div>
      )}

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Direktori Kampanye</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Tabel Kampanye ({filteredCampaigns.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kode atau nama..."
              className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
            />
            <select
              aria-label="Filter tahap kampanye"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
            >
              <option value="ALL">Semua Tahap</option>
              {STAGE_META.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
            {canManageCampaign && (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
              >
                <Icon name="plus" size={14} />
                <span>{showCreate ? "Tutup Form" : "Buat Kampanye"}</span>
              </button>
            )}
          </div>
        </div>

        {showCreate && canManageCampaign && (
          <form
            onSubmit={handleCreateCampaign}
            className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">Kode</label>
              <input
                type="text"
                value={cCode}
                onChange={(e) => setCCode(e.target.value)}
                placeholder="KMP-2026-02"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Nama Kampanye
              </label>
              <input
                type="text"
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Kampanye Sosialisasi Wilayah"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Pagu Anggaran (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={cBudget}
                onChange={(e) => setCBudget(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Deskripsi Singkat
              </label>
              <input
                type="text"
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                placeholder="Tujuan utama kampanye"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">Mulai</label>
              <input
                type="date"
                value={cStart}
                onChange={(e) => setCStart(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
              />
            </div>
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">Selesai</label>
                <input
                  type="date"
                  value={cEnd}
                  onChange={(e) => setCEnd(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#272B30] px-4 text-white text-[12px] font-semibold cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>
        )}

        {/* Tabel Daftar Kampanye */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                <th className="py-3 pr-4">Kode &amp; Nama Kampanye</th>
                <th className="py-3 px-3">Tahap</th>
                <th className="py-3 px-3">Pagu Anggaran</th>
                <th className="py-3 px-3">Isi Kampanye</th>
                <th className="py-3 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#8A94A0]">
                    Memuat daftar kampanye...
                  </td>
                </tr>
              ) : pagedCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#8A94A0]">
                    Belum ada kampanye yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                pagedCampaigns.map((c) => {
                  const st = getStageInfo(c.status);
                  return (
                    <tr key={c.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-3.5 pr-4">
                        <div className="font-mono text-[11px] text-[#6B7480]">{c.code}</div>
                        <div className="font-medium text-[#1F2328]">{c.name}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <Badge tone={c.status === "EXECUTION" ? "green" : "slate"}>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-3 font-medium tabular-nums text-[#1F2328]">
                        {rupiah(c.totalBudget)}
                      </td>
                      <td className="py-3.5 px-3 text-[12px] text-[#4B525B]">
                        {c._count?.regions || 0} Wilayah · {c.targets?.length || 0} Target ·{" "}
                        {c._count?.activities || 0} Aktivitas
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openWorkspace(c)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#272B30] px-3 text-[11.5px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
                        >
                          <span>Buka Workspace</span>
                          <Icon name="arrowRight" size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-[12px] text-[#6B7480]">
          <span>
            Halaman {currentPage} dari {totalPages} ({filteredCampaigns.length} kampanye)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 font-medium text-[#1F2328] disabled:opacity-40 cursor-pointer"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 font-medium text-[#1F2328] disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
