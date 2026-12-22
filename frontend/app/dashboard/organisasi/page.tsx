"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, PageIntro } from "@/components/dashboard/ui";
import { hasPermission, isPrivilegedRole } from "@/lib/auth/rbac";

type RoleItem = {
  id: string;
  code: string;
  name: string;
  scopeLevel?: "ORG" | "UNIT_TREE" | "UNIT" | "OWN";
  isExternal?: boolean;
  allowPii?: boolean;
  permissions: string[];
  _count?: { userRoles?: number; users?: number };
};

type UnitItem = {
  id: string;
  code: string;
  name: string;
  unitType: string;
  path?: string;
  depth?: number;
  parent?: { id: string; code: string; name: string } | null;
  _count?: { userUnitScopes?: number; users?: number };
};

type UserItem = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roleId: string | null;
  unitId: string | null;
  role?: { id: string; code: string; name: string } | null;
  unit?: { id: string; code: string; name: string } | null;
};

type TabKey = "users" | "units" | "roles";

export default function OrganizationAdminPage() {
  const [tab, setTab] = useState<TabKey>("users");
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [myPermissions, setMyPermissions] = useState<string[]>([]);
  const [myScope, setMyScope] = useState<string>("ORG");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form User
  const [uName, setUName] = useState("");
  const [uEmail, setUEmail] = useState("");
  const [uPassword, setUPassword] = useState("Password123!");
  const [uRoleId, setURoleId] = useState("");
  const [uUnitId, setUUnitId] = useState("");

  // Form Unit
  const UNIT_TIER_PRESETS = ["Level 0 (Pusat)", "Level 1", "Level 2", "Level 3", "Level 4", "Level 5"];
  const [unitCode, setUnitCode] = useState("");
  const [unitName, setUnitName] = useState("");
  const [unitType, setUnitType] = useState("Level 1");
  const [unitCustomType, setUnitCustomType] = useState("");
  const [unitParentId, setUnitParentId] = useState("");

  // Edit Unit Fleksibel
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitName, setEditUnitName] = useState("");
  const [editUnitType, setEditUnitType] = useState("Level 1");
  const [editUnitCustomType, setEditUnitCustomType] = useState("");
  const [editUnitParentId, setEditUnitParentId] = useState("");

  // Form Role
  const [roleCode, setRoleCode] = useState("");
  const [roleName, setRoleName] = useState("");
  const [rolePerms, setRolePerms] = useState("dashboard:read, reports:read");

  // Edit Role (khusus SUPER_ADMIN)
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [editRoleName, setEditRoleName] = useState("");
  const [editRoleScope, setEditRoleScope] = useState<"ORG" | "UNIT_TREE" | "UNIT" | "OWN">("UNIT_TREE");
  const [editRoleAllowPii, setEditRoleAllowPii] = useState(false);
  const [editRolePerms, setEditRolePerms] = useState("");

  const isWildcard = myPermissions.includes("*");
  const canManageRoles = hasPermission(myPermissions, "roles:manage");
  const showRolesTab = canManageRoles || (myScope === "ORG" && hasPermission(myPermissions, "roles:read"));

  const assignableRoles = useMemo(() => {
    const filtered = isWildcard
      ? roles
      : roles.filter((r) => {
          if (isPrivilegedRole(r)) return false;
          if (myScope !== "ORG" && r.scopeLevel === "ORG") return false;
          return true;
        });

    const ROLE_ORDER: Record<string, number> = {
      SUPER_ADMIN: 1,
      CAMPAIGN_DIRECTOR: 2,
      CAMPAIGN_MANAGER: 3,
      FINANCE_APPROVER: 4,
      MANAJEMEN: 5,
      ADMIN_WILAYAH: 10,
      KOORDINATOR_WILAYAH: 11,
      SEKRETARIS_WILAYAH: 12,
      BENDAHARA_WILAYAH: 13,
      FIELD_SUPERVISOR: 14,
      OPERATOR: 30,
      AUDITOR: 40,
      DONOR: 41,
    };

    return [...filtered].sort(
      (a, b) => (ROLE_ORDER[a.code] ?? 99) - (ROLE_ORDER[b.code] ?? 99)
    );
  }, [roles, isWildcard, myScope]);

  const groupedAssignableRoles = useMemo(() => {
    const groups: Array<{ label: string; items: RoleItem[] }> = [
      {
        label: "Tingkat Pusat / Organisasi",
        items: assignableRoles.filter((r) => r.scopeLevel === "ORG" && !r.isExternal),
      },
      {
        label: "Tingkat Wilayah & Unit (cakupan = unit penempatan)",
        items: assignableRoles.filter((r) => r.scopeLevel === "UNIT_TREE"),
      },
      {
        label: "Tim Lapangan",
        items: assignableRoles.filter((r) => r.code === "OPERATOR"),
      },
      {
        label: "Pengawas & Mitra Eksternal",
        items: assignableRoles.filter((r) => r.isExternal),
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [assignableRoles]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, rRes, unRes, usRes] = await Promise.all([
        fetch("/api/backend/auth/me"),
        fetch("/api/backend/admin/roles"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/admin/users"),
      ]);

      if (meRes.ok) {
        const meJson = await meRes.json();
        if (meJson.success && meJson.data) {
          if (Array.isArray(meJson.data.permissions)) setMyPermissions(meJson.data.permissions);
          if (meJson.data.effectiveScopeLevel) setMyScope(meJson.data.effectiveScopeLevel);
        }
      }

      if (rRes.status === 403) {
        setForbidden(true);
        return;
      }

      const [rJson, unJson, usJson] = await Promise.all([
        rRes.json(),
        unRes.json(),
        usRes.json(),
      ]);

      if (rJson.success && Array.isArray(rJson.data)) {
        setRoles(rJson.data);
      }
      if (unJson.success && Array.isArray(unJson.data)) {
        setUnits(unJson.data);
        if (!uUnitId && unJson.data[0]) setUUnitId(unJson.data[0].id);
      }
      if (usJson.success && Array.isArray(usJson.data)) setUsers(usJson.data);
    } finally {
      setLoading(false);
    }
  }, [uRoleId, uUnitId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (assignableRoles.length > 0 && (!uRoleId || !assignableRoles.some((r) => r.id === uRoleId))) {
      setURoleId(assignableRoles[0].id);
    }
  }, [assignableRoles, uRoleId]);

  useEffect(() => {
    if (myScope !== "ORG" && !unitParentId && units[0]) {
      setUnitParentId(units[0].id);
    }
  }, [myScope, unitParentId, units]);

  const sortedUnits = useMemo(() => {
    return [...units].sort((a, b) => (a.path || a.code).localeCompare(b.path || b.code));
  }, [units]);
  const minDepth = useMemo(() => {
    if (sortedUnits.length === 0) return 0;
    return Math.min(...sortedUnits.map((u) => u.depth ?? 0));
  }, [sortedUnits]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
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
      setError(json.message || "Gagal menambah user.");
      return;
    }
    setFeedback(`User ${uEmail} berhasil dibuat.`);
    setUName("");
    setUEmail("");
    await loadAll();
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
      setError(json.message || "Gagal memperbarui akses user.");
      return;
    }
    setFeedback("Akses/status user berhasil diperbarui.");
    await loadAll();
  }

  async function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const resolvedType = (unitType === "__CUSTOM__" ? unitCustomType : unitType).trim();
    if (resolvedType.length < 2) {
      setError("Label / Tingkat Wilayah minimal 2 karakter.");
      return;
    }
    const res = await fetch("/api/backend/admin/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: unitCode.trim().toUpperCase(),
        name: unitName.trim(),
        unitType: resolvedType,
        parentId: unitParentId || null,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal menambah unit.");
      return;
    }
    setFeedback(`Unit ${unitName} berhasil dibuat.`);
    setUnitCode("");
    setUnitName("");
    setUnitCustomType("");
    await loadAll();
  }

  function startEditUnit(u: UnitItem) {
    setEditingUnitId(u.id);
    setEditUnitName(u.name);
    if (UNIT_TIER_PRESETS.includes(u.unitType)) {
      setEditUnitType(u.unitType);
      setEditUnitCustomType("");
    } else {
      setEditUnitType("__CUSTOM__");
      setEditUnitCustomType(u.unitType);
    }
    setEditUnitParentId(u.parent?.id || "");
    setError(null);
    setFeedback(null);
  }

  async function handleUpdateUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUnitId) return;
    setError(null);
    setFeedback(null);
    const resolvedType = (editUnitType === "__CUSTOM__" ? editUnitCustomType : editUnitType).trim();
    if (resolvedType.length < 2) {
      setError("Label / Tingkat Wilayah minimal 2 karakter.");
      return;
    }
    const res = await fetch(`/api/backend/admin/units/${editingUnitId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editUnitName.trim(),
        unitType: resolvedType,
        parentId: editUnitParentId || null,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui unit.");
      return;
    }
    setFeedback(`Unit "${editUnitName.trim()}" & struktur turunannya berhasil diperbarui.`);
    setEditingUnitId(null);
    await loadAll();
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const permissions = rolePerms
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    const res = await fetch("/api/backend/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: roleCode.trim().toUpperCase(),
        name: roleName.trim(),
        permissions,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal membuat role (khusus Super Admin).");
      return;
    }
    setFeedback(`Role ${roleName} berhasil dibuat.`);
    setRoleCode("");
    setRoleName("");
    await loadAll();
  }

  function startEditRole(r: RoleItem) {
    setEditingRoleId(r.id);
    setEditRoleName(r.name);
    setEditRoleScope(r.scopeLevel || "UNIT_TREE");
    setEditRoleAllowPii(Boolean(r.allowPii));
    setEditRolePerms((Array.isArray(r.permissions) ? r.permissions : []).join(", "));
    setError(null);
    setFeedback(null);
  }

  async function handleUpdateRole(e: React.FormEvent) {
    e.preventDefault();
    if (!editingRoleId) return;
    setError(null);
    setFeedback(null);
    const permissions = editRolePerms
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    const res = await fetch(`/api/backend/admin/roles/${editingRoleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editRoleName.trim(),
        scopeLevel: editRoleScope,
        allowPii: editRoleAllowPii,
        permissions,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui role.");
      return;
    }
    setFeedback(`Role "${editRoleName.trim()}" berhasil diperbarui.`);
    setEditingRoleId(null);
    await loadAll();
  }

  if (forbidden) {
    return (
      <Card className="p-8 text-center">
        <Eyebrow>Akses Dibatasi (RBAC)</Eyebrow>
        <h2 className="mt-2 text-[18px] font-medium text-[#1F2328]">
          Halaman Khusus Super Admin &amp; Administrator
        </h2>
        <p className="mt-2 text-[13px] text-[#6B7480]">
          Role Anda tidak memiliki izin untuk mengelola unit, user, atau hak akses organisasi.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="UC-02 & UC-04 · Manajemen Organisasi"
        title="Pengaturan Unit, User, dan Hak Akses"
        note="Seluruh data di halaman ini terisolasi pada organisasi Anda saja. Ubah role atau unit user secara langsung untuk menguji pemisahan tampilan dan akses."
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "users", label: `User & Penugasan (${users.length})` },
            { key: "units", label: `Unit Organisasi (${units.length})` },
            ...(showRolesTab ? [{ key: "roles", label: `Role & Permissions (${roles.length})` }] : []),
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

      {(error || feedback) && (
        <Card className="px-4 py-3">
          {error && <p className="text-[12.5px] text-[#B42318]">{error}</p>}
          {feedback && <p className="text-[12.5px] text-[#2E5B42]">{feedback}</p>}
        </Card>
      )}

      {/* TAB USERS */}
      {tab === "users" && (
        <div className="space-y-6">
          <Card className="p-6">
            <Eyebrow>Tambah Anggota Organisasi</Eyebrow>
            <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
              Buat Akun User Baru
            </h2>
            <form
              onSubmit={handleCreateUser}
              className="mt-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  placeholder="Nama user"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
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
                  placeholder="user@org.id"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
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
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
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
                  {groupedAssignableRoles.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.items.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Unit / Kawasan Tugas
                </label>
                <select
                  value={uUnitId}
                  onChange={(e) => setUUnitId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {sortedUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {`Level ${u.depth ?? 0} · ${u.name}`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] cursor-pointer"
                >
                  <Icon name="plus" size={13} />
                  <span>Tambah User</span>
                </button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <Eyebrow>Atur Role &amp; Unit per User</Eyebrow>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[740px]">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 px-4">Role Akses</th>
                    <th className="py-3 px-4">Unit Tugas</th>
                    <th className="py-3 pl-4 text-right">Status Akun</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-3.5 pr-4">
                        <div className="font-medium text-[#1F2328]">{u.fullName}</div>
                        <div className="text-[11.5px] text-[#8A94A0]">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`Role ${u.fullName}`}
                          value={u.roleId || ""}
                          onChange={(e) =>
                            handleUpdateUser(u.id, { roleId: e.target.value })
                          }
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                        >
                          {groupedAssignableRoles.map((group) => (
                            <optgroup key={group.label} label={group.label}>
                              {group.items.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          aria-label={`Unit ${u.fullName}`}
                          value={u.unitId || ""}
                          onChange={(e) =>
                            handleUpdateUser(u.id, {
                              unitId: e.target.value || null,
                            })
                          }
                          className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                        >
                          {myScope === "ORG" && <option value="">Tanpa Unit</option>}
                          {sortedUnits.map((un) => (
                            <option key={un.id} value={un.id}>
                              {`Level ${un.depth ?? 0} · ${un.name}`}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateUser(u.id, { isActive: !u.isActive })
                          }
                          className="cursor-pointer"
                        >
                          <Badge tone={u.isActive ? "green" : "amber"}>
                            {u.isActive ? "Aktif" : "Nonaktif"}
                          </Badge>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!loading && users.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-[#8A94A0]">
                        Belum ada user di organisasi ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* TAB UNITS */}
      {tab === "units" && (
        <div className="space-y-6">
          <Card className="p-6">
            <Eyebrow>Tambah Unit Baru</Eyebrow>
            <form
              onSubmit={handleCreateUnit}
              className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
            >
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Kode Unit
                </label>
                <input
                  type="text"
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value)}
                  placeholder="UNIT-BANTEN"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Nama Unit
                </label>
                <input
                  type="text"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  placeholder="Wilayah Banten"
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Tingkat (Level)
                </label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {UNIT_TIER_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                  <option value="__CUSTOM__">+ Ketik Label Sendiri...</option>
                </select>
                {unitType === "__CUSTOM__" && (
                  <input
                    type="text"
                    value={unitCustomType}
                    onChange={(e) => setUnitCustomType(e.target.value)}
                    placeholder="Misal: Level 6 / Tim Khusus"
                    className="mt-2 w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
                    required
                  />
                )}
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Parent Wilayah (Induk)
                </label>
                <select
                  value={unitParentId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setUnitParentId(pid);
                    const pUnit = sortedUnits.find((x) => x.id === pid);
                    const nextLevel = pUnit ? (pUnit.depth ?? 0) + 1 : 0;
                    if (unitType !== "__CUSTOM__") {
                      if (nextLevel === 0) setUnitType("Level 0 (Pusat)");
                      else if (nextLevel <= 5) setUnitType(`Level ${nextLevel}`);
                      else {
                        setUnitType("__CUSTOM__");
                        setUnitCustomType(`Level ${nextLevel}`);
                      }
                    }
                  }}
                  required={myScope !== "ORG"}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {myScope === "ORG" && <option value="">Tidak ada (Root / Level 0)</option>}
                  {sortedUnits.map((u) => {
                    const lvl = u.depth ?? 0;
                    const prefix = lvl > 0 ? `${"— ".repeat(lvl)}` : "";
                    return (
                      <option key={u.id} value={u.id}>
                        {prefix}{u.name} (Level {lvl})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="sm:col-span-4 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] cursor-pointer"
                >
                  <Icon name="plus" size={13} />
                  <span>Tambah Unit</span>
                </button>
              </div>
            </form>
          </Card>

          <Card className="p-6">
            <Eyebrow>Pohon Struktur Unit &amp; Pejabat Terpasang</Eyebrow>
            <div className="mt-4 divide-y divide-[#E5E7EB]">
              {sortedUnits.map((u) => {
                const relDepth = Math.max(0, (u.depth ?? 0) - minDepth);
                const unitMembers = users.filter((usr) => usr.unitId === u.id);
                return (
                  <div
                    key={u.id}
                    style={{ paddingLeft: `${relDepth * 24}px` }}
                    className="py-3.5 space-y-2 text-[13px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-medium text-[#1F2328]">
                          {relDepth > 0 && (
                            <span className="text-[#8A94A0] mr-1.5 font-mono">└─</span>
                          )}
                          {u.name}{" "}
                          <span className="font-mono text-[11px] text-[#8A94A0]">
                            ({u.code})
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#6B7480]">
                          Level {u.depth ?? 0} · Label: {u.unitType} · Parent: {u.parent?.name || "Root"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone="slate">
                          {u._count?.userUnitScopes ?? u._count?.users ?? 0} user
                        </Badge>
                        <button
                          type="button"
                          onClick={() =>
                            editingUnitId === u.id ? setEditingUnitId(null) : startEditUnit(u)
                          }
                          className="h-7 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                        >
                          {editingUnitId === u.id ? "Tutup" : "Edit"}
                        </button>
                      </div>
                    </div>
                    {editingUnitId === u.id && (
                      <form
                        onSubmit={handleUpdateUnit}
                        className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                      >
                        <div>
                          <label className="block text-[10.5px] font-medium text-[#4B525B] mb-1">
                            Nama Unit
                          </label>
                          <input
                            type="text"
                            value={editUnitName}
                            onChange={(e) => setEditUnitName(e.target.value)}
                            className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-medium text-[#4B525B] mb-1">
                            Tingkat (Level)
                          </label>
                          <select
                            value={editUnitType}
                            onChange={(e) => setEditUnitType(e.target.value)}
                            className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none"
                          >
                            {UNIT_TIER_PRESETS.map((preset) => (
                              <option key={preset} value={preset}>
                                {preset}
                              </option>
                            ))}
                            <option value="__CUSTOM__">+ Ketik Label Sendiri...</option>
                          </select>
                          {editUnitType === "__CUSTOM__" && (
                            <input
                              type="text"
                              value={editUnitCustomType}
                              onChange={(e) => setEditUnitCustomType(e.target.value)}
                              placeholder="Misal: Dapil / Kecamatan"
                              className="mt-1.5 w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                              required
                            />
                          )}
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-medium text-[#4B525B] mb-1">
                            Parent Wilayah Atas
                          </label>
                          <select
                            value={editUnitParentId}
                            onChange={(e) => setEditUnitParentId(e.target.value)}
                            className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none"
                          >
                            {myScope === "ORG" && <option value="">Tidak ada (Root / Tingkat 0)</option>}
                            {sortedUnits
                              .filter((cand) => cand.id !== u.id)
                              .map((cand) => {
                                const lvl = cand.depth ?? 0;
                                const prefix = lvl > 0 ? `${"— ".repeat(lvl)}` : "";
                                return (
                                  <option key={cand.id} value={cand.id}>
                                    {prefix}{cand.name} (Level {lvl})
                                  </option>
                                );
                              })}
                          </select>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            className="flex-1 h-8 rounded-lg bg-[#272B30] text-white text-[11.5px] font-semibold cursor-pointer"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUnitId(null)}
                            className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11.5px] text-[#4B525B] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </form>
                    )}
                    {unitMembers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pl-4">
                        {unitMembers.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-[#FAFAFB] px-2 py-0.5 text-[11px] text-[#4B525B]"
                          >
                            <strong className="text-[#1F2328]">{m.role?.name || "Anggota"}:</strong>
                            <span>{m.fullName}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* TAB ROLES */}
      {tab === "roles" && showRolesTab && (
        <div className="space-y-6">
          {canManageRoles && (
            <Card className="p-6">
              <Eyebrow>Tambah Role Custom (Khusus Super Admin)</Eyebrow>
              <form
                onSubmit={handleCreateRole}
                className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Kode Role
                  </label>
                  <input
                    type="text"
                    value={roleCode}
                    onChange={(e) => setRoleCode(e.target.value)}
                    placeholder="AUDITOR"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Nama Role
                  </label>
                  <input
                    type="text"
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="Auditor Lapangan"
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                    Permissions (pisah koma)
                  </label>
                  <input
                    type="text"
                    value={rolePerms}
                    onChange={(e) => setRolePerms(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[#E5E7EB] px-3 text-[12.5px] outline-none"
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#272B30] px-4 text-[12px] font-medium text-white hover:bg-[#1b1e22] cursor-pointer"
                  >
                    <Icon name="plus" size={13} />
                    <span>Tambah Role</span>
                  </button>
                </div>
              </form>
            </Card>
          )}

          <Card className="p-6 space-y-6">
            <div>
              <Eyebrow>Hierarki Role &amp; Hak Akses Organisasi (Pusat → Wilayah → Unit/Posko)</Eyebrow>
            </div>
            {[
              {
                title: "1. Level Pusat / Organisasi (Scope: ORG)",
                items: roles.filter((r) => !r.isExternal && (r.scopeLevel === "ORG" || !r.scopeLevel)),
              },
              {
                title: "2. Level Wilayah / Provinsi (Scope: UNIT_TREE)",
                items: roles.filter((r) => !r.isExternal && r.scopeLevel === "UNIT_TREE"),
              },
              {
                title: "3. Level Unit / Posko & Lapangan (Scope: UNIT / OWN)",
                items: roles.filter(
                  (r) => !r.isExternal && (r.scopeLevel === "UNIT" || r.scopeLevel === "OWN")
                ),
              },
              {
                title: "4. Pihak Eksternal (Read-Only)",
                items: roles.filter((r) => r.isExternal),
              },
            ]
              .filter((grp) => grp.items.length > 0)
              .map((grp) => (
                <div key={grp.title} className="space-y-2">
                  <div className="text-[12px] font-semibold text-[#1F2328] bg-[#F4F5F7] px-3 py-1.5 rounded-lg">
                    {grp.title}
                  </div>
                  <div className="divide-y divide-[#E5E7EB]">
                    {grp.items.map((r) => (
                      <div key={r.id} className="py-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="font-medium text-[#1F2328] text-[14px]">
                              {r.name}
                            </span>{" "}
                            <span className="font-mono text-[11px] text-[#8A94A0]">
                              ({r.code} · {r.scopeLevel || "ORG"})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge tone="slate">{r._count?.userRoles ?? r._count?.users ?? 0} user</Badge>
                            {canManageRoles && r.code !== "SUPER_ADMIN" && (
                              <button
                                type="button"
                                onClick={() =>
                                  editingRoleId === r.id ? setEditingRoleId(null) : startEditRole(r)
                                }
                                className="h-7 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-medium text-[#1F2328] hover:bg-[#F4F5F7] cursor-pointer"
                              >
                                {editingRoleId === r.id ? "Tutup" : "Edit"}
                              </button>
                            )}
                          </div>
                        </div>
                        {editingRoleId === r.id && (
                          <form
                            onSubmit={handleUpdateRole}
                            className="rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] p-3 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                          >
                            <div>
                              <label className="block text-[10.5px] font-medium text-[#4B525B] mb-1">
                                Nama Role
                              </label>
                              <input
                                type="text"
                                value={editRoleName}
                                onChange={(e) => setEditRoleName(e.target.value)}
                                className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                                required
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-medium text-[#4B525B] mb-1">
                                Scope Level
                              </label>
                              <select
                                value={editRoleScope}
                                onChange={(e) =>
                                  setEditRoleScope(
                                    e.target.value as "ORG" | "UNIT_TREE" | "UNIT" | "OWN"
                                  )
                                }
                                className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[12px] outline-none"
                              >
                                <option value="ORG">ORG (Seluruh Organisasi)</option>
                                <option value="UNIT_TREE">UNIT_TREE (Wilayah &amp; Turunan)</option>
                                <option value="UNIT">UNIT (1 Unit Saja)</option>
                                <option value="OWN">OWN (Milik Sendiri)</option>
                              </select>
                            </div>
                            <div className="flex items-center gap-2 h-8">
                              <input
                                id={`pii-${r.id}`}
                                type="checkbox"
                                checked={editRoleAllowPii}
                                onChange={(e) => setEditRoleAllowPii(e.target.checked)}
                                className="h-4 w-4"
                              />
                              <label htmlFor={`pii-${r.id}`} className="text-[12px] text-[#1F2328]">
                                Izinkan PII Mentah
                              </label>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="flex-1 h-8 rounded-lg bg-[#272B30] text-white text-[11.5px] font-semibold cursor-pointer"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRoleId(null)}
                                className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[11.5px] text-[#4B525B] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                            <div className="sm:col-span-4">
                              <label className="block text-[10.5px] font-medium text-[#4B525B] mb-1">
                                Permissions (pisah koma)
                              </label>
                              <input
                                type="text"
                                value={editRolePerms}
                                onChange={(e) => setEditRolePerms(e.target.value)}
                                className="w-full h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 font-mono text-[11.5px] outline-none"
                              />
                            </div>
                          </form>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {(Array.isArray(r.permissions) ? r.permissions : []).map((p) => (
                            <span
                              key={p}
                              className="rounded border border-[#E5E7EB] bg-[#FAFAFB] px-2 py-0.5 font-mono text-[11px] text-[#4B525B]"
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </Card>
        </div>
      )}
    </div>
  );
}
