"use client";

import React, { useCallback, useEffect, useState } from "react";
import Icon from "@/components/dashboard/Icon";
import { Badge, Card, Eyebrow, PageIntro } from "@/components/dashboard/ui";

type PlanRow = {
  id: string;
  code: string;
  name: string;
  maxUsers: number;
  maxUnits: number;
  maxStorageGb: number;
  monthlyPrice: number;
};

type OrgRow = {
  id: string;
  code: string;
  name: string;
  status: "ACTIVE" | "SUSPENDED" | "TRIAL";
  createdAt: string;
  subscription?: {
    planId: string;
    status: string;
    customMaxUsers?: number | null;
    customMaxUnits?: number | null;
    customMaxStorage?: number | null;
    usedStorageMb?: number;
    plan?: PlanRow | null;
  } | null;
  _count?: { users: number; orgUnits: number; fieldReports: number };
};

type GlobalAuditRow = {
  id: string;
  action: string;
  entityName: string;
  createdAt: string;
  actor?: { fullName: string; email: string } | null;
  organization?: { code: string; name: string } | null;
};

export default function PlatformPage() {
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [audits, setAudits] = useState<GlobalAuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "TRIAL">("ACTIVE");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("Password123!");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [orgRes, planRes, audRes] = await Promise.all([
        fetch("/api/backend/platform/orgs"),
        fetch("/api/backend/platform/plans"),
        fetch("/api/backend/platform/audit?limit=25"),
      ]);
      if (orgRes.status === 403) {
        setForbidden(true);
        return;
      }
      const orgJson = await orgRes.json();
      const audJson = await audRes.json();
      if (orgJson.success && Array.isArray(orgJson.data)) setOrgs(orgJson.data);
      if (planRes.ok) {
        const planJson = await planRes.json();
        if (planJson.success && Array.isArray(planJson.data)) setPlans(planJson.data);
      }
      if (audJson.success && Array.isArray(audJson.data)) setAudits(audJson.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleOnboard(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const res = await fetch("/api/backend/platform/orgs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          status,
          adminFullName: adminFullName.trim(),
          adminEmail: adminEmail.trim(),
          adminPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.message || "Gagal membuat organisasi baru.");
        return;
      }
      setMessage(
        `Organisasi ${json.data?.organization?.name} berhasil di-onboarding. Login Super Admin: ${adminEmail}`
      );
      setCode("");
      setName("");
      setAdminFullName("");
      setAdminEmail("");
      await loadData();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(
    id: string,
    nextStatus: "ACTIVE" | "SUSPENDED" | "TRIAL"
  ) {
    setMessage(null);
    setError(null);
    const res = await fetch(`/api/backend/platform/orgs/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui status organisasi.");
      return;
    }
    setMessage(`Status organisasi diperbarui menjadi ${nextStatus}.`);
    await loadData();
  }

  async function handlePlanChange(orgId: string, planId: string) {
    setMessage(null);
    setError(null);
    const res = await fetch(`/api/backend/platform/orgs/${orgId}/subscription`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.message || "Gagal memperbarui paket langganan.");
      return;
    }
    setMessage("Paket langganan organisasi berhasil diperbarui.");
    await loadData();
  }

  if (forbidden) {
    return (
      <Card className="p-8 text-center">
        <Eyebrow>Akses Dibatasi (RBAC)</Eyebrow>
        <h2 className="mt-2 text-[18px] font-medium text-[#1F2328]">
          Halaman Khusus Platform Owner
        </h2>
        <p className="mt-2 text-[13px] text-[#6B7480]">
          Akun Anda terikat pada satu tenant dan tidak memiliki akses lintas organisasi.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Level Platform (Global — Lintas Tenant)"
        title="Kelola Tenant & Onboarding Organisasi"
        note="Buat organisasi baru untuk menguji isolasi data multi-tenant. Setiap organisasi otomatis memiliki 5 role standar, Unit Pusat, dan akun Super Admin."
      />

      {/* Onboarding Tenant Form */}
      <Card className="p-6">
        <Eyebrow>UC-00 · Onboarding</Eyebrow>
        <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
          Tambah Organisasi (Tenant) Baru
        </h2>

        <form
          onSubmit={handleOnboard}
          className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <div>
            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
              Kode Organisasi
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="MISAL: ORG-NUSANTARA"
              className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 text-[12.5px] outline-none focus:bg-white"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
              Nama Organisasi
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Organisasi Nusantara"
              className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 text-[12.5px] outline-none focus:bg-white"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
              Status Awal
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "ACTIVE" | "TRIAL")}
              className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-white px-3 text-[12.5px] outline-none"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="TRIAL">TRIAL</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
              Nama Super Admin Tenant
            </label>
            <input
              type="text"
              value={adminFullName}
              onChange={(e) => setAdminFullName(e.target.value)}
              placeholder="Admin Nusantara"
              className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 text-[12.5px] outline-none focus:bg-white"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
              Email Super Admin
            </label>
            <input
              type="email"
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@nusantara.id"
              className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 text-[12.5px] outline-none focus:bg-white"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#4B525B] mb-1">
              Password Awal Super Admin
            </label>
            <input
              type="text"
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className="w-full h-10 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 text-[12.5px] outline-none focus:bg-white"
              required
            />
          </div>

          {(error || message) && (
            <div className="sm:col-span-3">
              {error && <p className="text-[12.5px] text-[#B42318]">{error}</p>}
              {message && <p className="text-[12.5px] text-[#2E5B42]">{message}</p>}
            </div>
          )}

          <div className="sm:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#272B30] px-5 text-[12.5px] font-semibold text-white hover:bg-[#1b1e22] disabled:opacity-60 cursor-pointer"
            >
              <Icon name="plus" size={14} />
              <span>{saving ? "Memproses..." : "Onboarding Organisasi"}</span>
            </button>
          </div>
        </form>
      </Card>

      {/* Organizations List */}
      <Card className="p-6">
        <Eyebrow>Daftar Tenant Terdaftar</Eyebrow>
        <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
          Semua Organisasi ({orgs.length})
        </h2>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-semibold tracking-[0.12em] uppercase text-[#8A94A0]">
                <th className="py-3 pr-4">Organisasi</th>
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Unit / User / Laporan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 pl-4 text-right">Ubah Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-[13px]">
              {orgs.map((org) => (
                <tr key={org.id} className="hover:bg-[#FAFAFB]">
                  <td className="py-3.5 pr-4">
                    <div className="font-medium text-[#1F2328]">{org.name}</div>
                    <div className="text-[11px] font-mono text-[#8A94A0]">
                      {org.id}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[12px] text-[#4B525B]">
                    {org.code}
                  </td>
                  <td className="py-3.5 px-4 text-[#4B525B] tabular-nums">
                    <div>
                      {org._count?.orgUnits ?? 0} unit · {org._count?.users ?? 0} user ·{" "}
                      {org._count?.fieldReports ?? 0} laporan
                    </div>
                    {org.subscription?.plan && (
                      <div className="text-[11px] text-[#8A94A0] mt-0.5">
                        Paket: <strong>{org.subscription.plan.code}</strong> (Max{" "}
                        {org.subscription.customMaxUsers ?? org.subscription.plan.maxUsers} user,{" "}
                        {org.subscription.customMaxUnits ?? org.subscription.plan.maxUnits} unit)
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <Badge
                      tone={
                        org.status === "ACTIVE"
                          ? "green"
                          : org.status === "TRIAL"
                          ? "slate"
                          : "amber"
                      }
                    >
                      {org.status}
                    </Badge>
                  </td>
                  <td className="py-3.5 pl-4 text-right space-x-2">
                    {plans.length > 0 && (
                      <select
                        aria-label={`Paket ${org.name}`}
                        value={org.subscription?.planId || ""}
                        onChange={(e) => handlePlanChange(org.id, e.target.value)}
                        className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2 text-[11.5px] outline-none"
                      >
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code}
                          </option>
                        ))}
                      </select>
                    )}
                    <select
                      aria-label={`Ubah status ${org.name}`}
                      value={org.status}
                      onChange={(e) =>
                        handleStatusChange(
                          org.id,
                          e.target.value as "ACTIVE" | "SUSPENDED" | "TRIAL"
                        )
                      }
                      className="h-8 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[12px] outline-none"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="TRIAL">TRIAL</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </td>
                </tr>
              ))}
              {!loading && orgs.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#8A94A0]">
                    Belum ada organisasi terdaftar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Global Audit */}
      <Card className="p-6">
        <Eyebrow>Audit Lintas Tenant</Eyebrow>
        <h2 className="mt-1 text-[16px] font-medium text-[#1F2328]">
          Aktivitas Platform Terbaru
        </h2>
        <div className="mt-4 divide-y divide-[#E5E7EB]">
          {audits.map((a) => (
            <div
              key={a.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3 text-[12.5px]"
            >
              <div>
                <span className="font-mono font-semibold text-[#1F2328]">
                  {a.action}
                </span>{" "}
                <span className="text-[#6B7480]">
                  ({a.entityName}) · Org: {a.organization?.code || "GLOBAL"} ·{" "}
                  {a.actor?.fullName || "System"}
                </span>
              </div>
              <span className="text-[11.5px] text-[#8A94A0]">
                {new Date(a.createdAt).toLocaleString("id-ID")}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
