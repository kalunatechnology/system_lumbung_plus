"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Avatar, Badge, Card, Eyebrow, ProgressBar } from "@/components/dashboard/ui";
import { hasPermission } from "@/lib/auth/rbac";

type BackendUser = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roleId: string | null;
  unitId: string | null;
  role?: { id: string; code: string; name: string } | null;
  unit?: { id: string; code: string; name: string } | null;
};

type BackendTask = {
  id: string;
  title: string;
  description?: string | null;
  assigneeId: string | null;
  unitId: string | null;
  eventId: string | null;
  dueAt?: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  assignee?: { id: string; fullName: string; email?: string } | null;
  unit?: { id: string; name: string; code?: string } | null;
  event?: { id: string; title: string } | null;
};

type RoleOption = {
  id: string;
  code: string;
  name: string;
  permissions?: string[];
};

type UnitOption = {
  id: string;
  code: string;
  name: string;
};

type EventOption = {
  id: string;
  title: string;
  unitId?: string | null;
};

const TASK_STATUS_LABEL: Record<BackendTask["status"], string> = {
  TODO: "Belum Mulai",
  IN_PROGRESS: "Sedang Berjalan",
  DONE: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default function TeamManagementPage() {
  const [users, setUsers] = useState<BackendUser[]>([]);
  const [tasks, setTasks] = useState<BackendTask[]>([]);
  const [rolesList, setRolesList] = useState<RoleOption[]>([]);
  const [unitsList, setUnitsList] = useState<UnitOption[]>([]);
  const [eventsList, setEventsList] = useState<EventOption[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [myUserId, setMyUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [region, setRegion] = useState("Semua");
  const [roleFilter, setRoleFilter] = useState("Semua");
  const [status, setStatus] = useState("Semua");

  // Form Tambah User
  const [showForm, setShowForm] = useState(false);
  const [uName, setUName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("Password123!");
  const [uRoleId, setURoleId] = useState("");
  const [uUnitId, setUUnitId] = useState("");

  // Form Buat Tugas (Relasi Unit -> Personel -> Event -> Task)
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [tTitle, setTTitle] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tAssigneeId, setTAssigneeId] = useState("");
  const [tUnitId, setTUnitId] = useState("");
  const [tEventId, setTEventId] = useState("");
  const [tDueAt, setTDueAt] = useState("");
  const [taskStatusFilter, setTaskStatusFilter] = useState("Semua");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isWildcard = myPermissions.includes("*");
  const canManageUsers = hasPermission(myPermissions, "users:manage");
  const canManageTasks = hasPermission(myPermissions, "tasks:manage");
  const canUpdateOwnTask = hasPermission(myPermissions, "tasks:update_own");

  const assignableRoles = useMemo(() => {
    if (isWildcard) return rolesList;
    return rolesList.filter((r) => {
      const perms = Array.isArray(r.permissions) ? r.permissions : [];
      return !perms.includes("*") && !perms.includes("roles:manage") && r.code !== "SUPER_ADMIN";
    });
  }, [rolesList, isWildcard]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, uRes, tRes, rRes, unRes, evRes] = await Promise.all([
        fetch("/api/backend/auth/me"),
        fetch("/api/backend/admin/users"),
        fetch("/api/backend/ops/tasks"),
        fetch("/api/backend/admin/roles"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/ops/events"),
      ]);

      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.success) {
          if (Array.isArray(meJson.data?.permissions)) {
            setMyPermissions(meJson.data.permissions);
          }
          const uid = meJson.data?.id || meJson.data?.user?.id;
          if (uid) {
            setMyUserId(uid);
          }
        }
      }
      if (uRes.ok) {
        const uJson = await uRes.json();
        if (uJson.success && Array.isArray(uJson.data)) setUsers(uJson.data);
      }
      if (tRes.ok) {
        const tJson = await tRes.json();
        if (tJson.success && Array.isArray(tJson.data)) setTasks(tJson.data);
      }
      if (rRes.ok) {
        const rJson = await rRes.json();
        if (rJson.success && Array.isArray(rJson.data)) setRolesList(rJson.data);
      }
      if (unRes.ok) {
        const unJson = await unRes.json();
        if (unJson.success && Array.isArray(unJson.data)) {
          setUnitsList(unJson.data);
          if (unJson.data[0]) {
            setUUnitId((prev) => prev || unJson.data[0].id);
            setTUnitId((prev) => prev || unJson.data[0].id);
          }
        }
      }
      if (evRes.ok) {
        const evJson = await evRes.json();
        if (evJson.success && Array.isArray(evJson.data)) setEventsList(evJson.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!uRoleId && assignableRoles[0]) {
      setURoleId(assignableRoles[0].id);
    }
  }, [assignableRoles, uRoleId]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch("/api/backend/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: uName.trim(),
          email: uEmail.trim(),
          password: uPassword,
          roleId: uRoleId,
          unitId: uUnitId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal menambahkan user.");
        return;
      }
      setFeedback(`User ${uEmail} berhasil ditambahkan dan ditugaskan ke unit.`);
      setUName("");
      setUEmail("");
      setShowForm(false);
      await loadAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateUser(
    id: string,
    patch: { roleId?: string; unitId?: string | null; isActive?: boolean }
  ) {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/backend/admin/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui data user.");
      return;
    }
    setFeedback("Penugasan/status user berhasil diperbarui.");
    await loadAll();
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!tTitle.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/backend/ops/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: tTitle.trim(),
          description: tDesc.trim() || null,
          assigneeId: tAssigneeId || null,
          unitId: tUnitId || null,
          eventId: tEventId || null,
          dueAt: tDueAt ? new Date(tDueAt).toISOString() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal membuat tugas baru.");
        return;
      }
      setFeedback(`Tugas "${tTitle.trim()}" berhasil dibuat dan ditugaskan.`);
      setTTitle("");
      setTDesc("");
      setTAssigneeId("");
      setTEventId("");
      setTDueAt("");
      setShowTaskForm(false);
      await loadAll();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateTaskStatus(taskId: string, nextStatus: BackendTask["status"]) {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/backend/ops/tasks/${taskId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal mengubah status tugas.");
      return;
    }
    setFeedback(`Status tugas diperbarui menjadi ${TASK_STATUS_LABEL[nextStatus]}.`);
    await loadAll();
  }

  async function handleReassignTask(taskId: string, patch: { assigneeId?: string | null; unitId?: string | null }) {
    setError(null);
    setFeedback(null);
    const res = await fetch(`/api/backend/ops/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui penugasan.");
      return;
    }
    setFeedback("Penugasan tugas berhasil diperbarui.");
    await loadAll();
  }

  const members = useMemo(() => {
    return users.map((u, idx) => {
      const myTasks = tasks.filter((t) => t.assigneeId === u.id);
      const doneCount = myTasks.filter((t) => t.status === "DONE").length;
      const totalCount = myTasks.length;
      const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
      return {
        id: u.id,
        code: `LP-${String(idx + 1).padStart(4, "0")}`,
        name: u.fullName,
        email: u.email,
        roleId: u.roleId,
        unitId: u.unitId,
        role: u.role?.name || "Anggota",
        roleCode: u.role?.code || "",
        region: u.unit?.name || "Unit Pusat",
        doneCount,
        totalCount,
        pct,
        isActive: u.isActive,
        status: u.isActive ? ("Aktif" as const) : ("Nonaktif" as const),
      };
    });
  }, [users, tasks]);

  const regions = useMemo(
    () => ["Semua", ...Array.from(new Set(members.map((m) => m.region)))],
    [members]
  );
  const roles = useMemo(
    () => ["Semua", ...Array.from(new Set(members.map((m) => m.role)))],
    [members]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return members.filter((m) => {
      if (region !== "Semua" && m.region !== region) return false;
      if (roleFilter !== "Semua" && m.role !== roleFilter) return false;
      if (status !== "Semua" && m.status !== status) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }, [members, query, region, roleFilter, status]);

  const filteredTasks = useMemo(() => {
    if (taskStatusFilter === "Semua") return tasks;
    return tasks.filter((t) => t.status === taskStatusFilter);
  }, [tasks, taskStatusFilter]);

  const koordinatorCount = members.filter(
    (m) => m.roleCode === "KOORDINATOR_WILAYAH" || m.roleCode === "KOORDINATOR"
  ).length;
  const operatorCount = members.filter((m) => m.roleCode === "OPERATOR").length;
  const doneTasksTotal = tasks.filter((t) => t.status === "DONE").length;
  const taskCompletion =
    tasks.length > 0 ? Math.round((doneTasksTotal / tasks.length) * 100) : 0;

  const summary = [
    { label: "Total Anggota", value: String(members.length) },
    { label: "Koordinator Wilayah", value: String(koordinatorCount) },
    { label: "Operator Lapangan", value: String(operatorCount) },
    { label: "Penyelesaian Tugas", value: `${taskCompletion}%` },
  ];

  return (
    <div className="space-y-6">
      {/* Dark Summary Banner */}
      <div className="rounded-xl bg-[#272B30] text-white grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
        {summary.map((item, idx) => (
          <div key={item.label} className="p-6">
            <div className="text-[10px] text-[#9AA3AE] font-mono">0{idx + 1}</div>
            <div className="mt-1 text-[12px] text-[#C8CFD6]">{item.label}</div>
            <div className="mt-2.5 text-[28px] font-semibold tracking-[-0.02em]">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {(error || feedback) && (
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3 text-[12.5px]">
          {error && <p className="text-[#B42318]">{error}</p>}
          {feedback && <p className="text-[#2E5B42]">{feedback}</p>}
        </div>
      )}

      {/* Directory Table */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Direktori Personel</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Kinerja Tim &amp; Penugasan Sub-Unit
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[12px] text-[#6B7480]">
              {loading ? "Memuat..." : `${filtered.length} anggota`}
            </span>
            {canManageUsers && (
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-3.5 text-[12px] font-semibold text-white hover:bg-[#1b1e22] cursor-pointer"
              >
                <Icon name="plus" size={14} />
                <span>{showForm ? "Tutup Form" : "Tambah User"}</span>
              </button>
            )}
          </div>
        </div>

        {showForm && canManageUsers && (
          <form
            onSubmit={handleCreateUser}
            className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                value={uName}
                onChange={(e) => setUName(e.target.value)}
                placeholder="Nama personel"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Email
              </label>
              <input
                type="email"
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                placeholder="personel@org.id"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Password
              </label>
              <input
                type="text"
                value={uPassword}
                onChange={(e) => setUPassword(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Role
              </label>
              <select
                value={uRoleId}
                onChange={(e) => setURoleId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
              >
                {assignableRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Sub-Unit
              </label>
              <select
                value={uUnitId}
                onChange={(e) => setUUnitId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
              >
                {unitsList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Menyimpan..." : "Simpan & Tugaskan"}
              </button>
            </div>
          </form>
        )}

        {/* Filters */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <label className="flex-1 min-w-[220px] flex items-center gap-2 h-10 rounded-lg border border-[#E5E7EB] px-3 text-[#8A94A0]">
            <Icon name="search" size={14} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, email, atau role..."
              className="flex-1 bg-transparent text-[12.5px] text-[#1F2328] placeholder:text-[#9AA3AE] outline-none"
            />
          </label>

          <select
            aria-label="Filter Wilayah"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] text-[#1F2328] outline-none"
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                {r === "Semua" ? "Semua Unit" : r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] text-[#1F2328] outline-none"
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {r === "Semua" ? "Semua Role" : r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] text-[#1F2328] outline-none"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        {/* Table */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                <th className="py-3 pr-4">Nama &amp; Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Sub-Unit Tugas</th>
                <th className="py-3 px-4">Progres Tugas</th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {filtered.map((m) => {
                const initials = m.name
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();
                const isTargetSuperAdmin = m.roleCode === "SUPER_ADMIN";
                const canEditThisRow = canManageUsers && (isWildcard || !isTargetSuperAdmin);

                return (
                  <tr key={m.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <Avatar initials={initials} />
                        <div>
                          <div className="font-medium text-[#1F2328]">{m.name}</div>
                          <div className="text-[11px] text-[#8A94A0]">
                            {m.code} · {m.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#4B525B]">
                      {canEditThisRow && assignableRoles.length > 0 ? (
                        <select
                          aria-label={`Ubah role ${m.name}`}
                          value={m.roleId || ""}
                          onChange={(e) => handleUpdateUser(m.id, { roleId: e.target.value })}
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none"
                        >
                          {assignableRoles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        m.role
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#4B525B]">
                      {canEditThisRow && unitsList.length > 0 ? (
                        <select
                          aria-label={`Pindah unit ${m.name}`}
                          value={m.unitId || ""}
                          onChange={(e) =>
                            handleUpdateUser(m.id, { unitId: e.target.value || null })
                          }
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none"
                        >
                          {unitsList.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        m.region
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <ProgressBar value={m.pct} className="w-24" />
                        <span className="text-[12px] text-[#4B525B] tabular-nums">
                          {m.doneCount}/{m.totalCount} tugas
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      {canEditThisRow ? (
                        <button
                          type="button"
                          onClick={() => handleUpdateUser(m.id, { isActive: !m.isActive })}
                          className="cursor-pointer"
                          title="Klik untuk ubah status aktif/nonaktif"
                        >
                          <Badge tone={m.isActive ? "green" : "amber"}>{m.status}</Badge>
                        </button>
                      ) : (
                        <Badge tone={m.isActive ? "green" : "amber"}>{m.status}</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#8A94A0]">
                    Tidak ada data anggota yang cocok.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Penugasan & Daftar Tugas Lapangan (UC-06 & UC-07) */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Eyebrow>Penugasan Operasional (UC-06 &amp; UC-07)</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Daftar Tugas &amp; Relasi Kegiatan Lapangan
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <select
              aria-label="Filter Status Tugas"
              value={taskStatusFilter}
              onChange={(e) => setTaskStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12px] text-[#1F2328] outline-none"
            >
              <option value="Semua">Semua Status ({tasks.length})</option>
              <option value="TODO">Belum Mulai</option>
              <option value="IN_PROGRESS">Sedang Berjalan</option>
              <option value="DONE">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
            {canManageTasks && (
              <button
                type="button"
                onClick={() => setShowTaskForm((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#64748B] px-3.5 text-[12px] font-semibold text-white hover:bg-[#566377] cursor-pointer"
              >
                <Icon name="plus" size={14} />
                <span>{showTaskForm ? "Tutup Form" : "Buat Tugas"}</span>
              </button>
            )}
          </div>
        </div>

        {showTaskForm && canManageTasks && (
          <form
            onSubmit={handleCreateTask}
            className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Judul Tugas
              </label>
              <input
                type="text"
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                placeholder="Misal: Pendataan posko dan verifikasi logistik RW 04"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Tenggat Waktu (Opsional)
              </label>
              <input
                type="datetime-local"
                value={tDueAt}
                onChange={(e) => setTDueAt(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Assign ke Personel
              </label>
              <select
                value={tAssigneeId}
                onChange={(e) => setTAssigneeId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
              >
                <option value="">-- Belum ditentukan --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.role?.name || "Anggota"})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Unit / Sub-Unit
              </label>
              <select
                value={tUnitId}
                onChange={(e) => setTUnitId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
              >
                <option value="">-- Unit Pusat --</option>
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
                value={tEventId}
                onChange={(e) => setTEventId(e.target.value)}
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
              >
                <option value="">-- Tanpa Kegiatan --</option>
                {eventsList.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                Instruksi / Deskripsi (Opsional)
              </label>
              <input
                type="text"
                value={tDesc}
                onChange={(e) => setTDesc(e.target.value)}
                placeholder="Catatan singkat pelaksanaan di lapangan"
                className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="h-9 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
              >
                {saving ? "Menyimpan..." : "Simpan Tugas"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                <th className="py-3 pr-4">Tugas &amp; Kegiatan</th>
                <th className="py-3 px-4">Penanggung Jawab</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4">Tenggat</th>
                <th className="py-3 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {filteredTasks.map((t) => {
                const canChangeStatus =
                  canManageTasks || (canUpdateOwnTask && t.assigneeId === myUserId);
                return (
                  <tr key={t.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-3.5 pr-4">
                      <div className="font-medium text-[#1F2328]">{t.title}</div>
                      <div className="text-[11px] text-[#8A94A0]">
                        {t.event?.title ? `Kegiatan: ${t.event.title}` : "Tugas Mandiri"}
                        {t.description ? ` · ${t.description}` : ""}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#4B525B]">
                      {canManageTasks && users.length > 0 ? (
                        <select
                          aria-label={`Assign personel ${t.title}`}
                          value={t.assigneeId || ""}
                          onChange={(e) =>
                            handleReassignTask(t.id, { assigneeId: e.target.value || null })
                          }
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none"
                        >
                          <option value="">Belum ditentukan</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.fullName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        t.assignee?.fullName || "Belum ditentukan"
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#4B525B]">
                      {t.unit?.name || "Unit Pusat"}
                    </td>
                    <td className="py-3.5 px-4 text-[#6B7480] text-[12px]">
                      {t.dueAt ? new Date(t.dueAt).toLocaleDateString("id-ID") : "-"}
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      {canChangeStatus ? (
                        <select
                          aria-label={`Ubah status ${t.title}`}
                          value={t.status}
                          onChange={(e) =>
                            handleUpdateTaskStatus(
                              t.id,
                              e.target.value as BackendTask["status"]
                            )
                          }
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] font-medium text-[#1F2328] outline-none"
                        >
                          <option value="TODO">Belum Mulai</option>
                          <option value="IN_PROGRESS">Sedang Berjalan</option>
                          <option value="DONE">Selesai</option>
                          <option value="CANCELLED">Dibatalkan</option>
                        </select>
                      ) : (
                        <Badge
                          tone={
                            t.status === "DONE"
                              ? "green"
                              : t.status === "IN_PROGRESS"
                              ? "slate"
                              : "amber"
                          }
                        >
                          {TASK_STATUS_LABEL[t.status]}
                        </Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && filteredTasks.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#8A94A0]">
                    Belum ada tugas pada filter ini.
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
