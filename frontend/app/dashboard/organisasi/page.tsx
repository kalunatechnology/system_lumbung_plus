"use client";

import React, { useCallback, useEffect, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, PageIntro } from "@/components/dashboard/ui";

type RoleItem = {
  id: string;
  code: string;
  name: string;
  permissions: string[];
  _count?: { users: number };
};

type UnitItem = {
  id: string;
  code: string;
  name: string;
  unitType: string;
  parent?: { id: string; code: string; name: string } | null;
  _count?: { users: number };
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
  const [unitCode, setUnitCode] = useState("");
  const [unitName, setUnitName] = useState("");
  const [unitType, setUnitType] = useState("REGION");
  const [unitParentId, setUnitParentId] = useState("");

  // Form Role
  const [roleCode, setRoleCode] = useState("");
  const [roleName, setRoleName] = useState("");
  const [rolePerms, setRolePerms] = useState("dashboard:read, reports:read");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, unRes, usRes] = await Promise.all([
        fetch("/api/backend/admin/roles"),
        fetch("/api/backend/admin/units"),
        fetch("/api/backend/admin/users"),
      ]);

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
        if (!uRoleId && rJson.data[0]) setURoleId(rJson.data[0].id);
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
    const res = await fetch("/api/backend/admin/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: unitCode.trim().toUpperCase(),
        name: unitName.trim(),
        unitType,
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
            { key: "roles", label: `Role & Permissions (${roles.length})` },
          ] as const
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
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Unit
                </label>
                <select
                  value={uUnitId}
                  onChange={(e) => setUUnitId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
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
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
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
                          <option value="">Tanpa Unit</option>
                          {units.map((un) => (
                            <option key={un.id} value={un.id}>
                              {un.name}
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
                  Tipe Unit
                </label>
                <select
                  value={unitType}
                  onChange={(e) => setUnitType(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  <option value="REGION">REGION</option>
                  <option value="FIELD">FIELD</option>
                  <option value="DIVISION">DIVISION</option>
                  <option value="HEADQUARTERS">HEADQUARTERS</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
                  Parent Unit
                </label>
                <select
                  value={unitParentId}
                  onChange={(e) => setUnitParentId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12.5px] outline-none"
                >
                  <option value="">Tidak ada (Root)</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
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
            <Eyebrow>Struktur Unit Organisasi</Eyebrow>
            <div className="mt-4 divide-y divide-[#E5E7EB]">
              {units.map((u) => (
                <div
                  key={u.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                >
                  <div>
                    <div className="font-medium text-[#1F2328]">
                      {u.name}{" "}
                      <span className="font-mono text-[11px] text-[#8A94A0]">
                        ({u.code})
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#6B7480]">
                      Tipe: {u.unitType} · Parent: {u.parent?.name || "Root"}
                    </div>
                  </div>
                  <Badge tone="slate">{u._count?.users ?? 0} user</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB ROLES */}
      {tab === "roles" && (
        <div className="space-y-6">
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

          <Card className="p-6">
            <Eyebrow>Daftar Role &amp; Hak Akses Organisasi</Eyebrow>
            <div className="mt-4 divide-y divide-[#E5E7EB]">
              {roles.map((r) => (
                <div key={r.id} className="py-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-medium text-[#1F2328] text-[14px]">
                        {r.name}
                      </span>{" "}
                      <span className="font-mono text-[11px] text-[#8A94A0]">
                        ({r.code})
                      </span>
                    </div>
                    <Badge tone="slate">{r._count?.users ?? 0} user</Badge>
                  </div>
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
          </Card>
        </div>
      )}
    </div>
  );
}
