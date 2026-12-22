"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import LumbungLogo from "@/components/LumbungLogo";
import Icon, { type IconName } from "@/components/dashboard/Icon";
import { Badge, Eyebrow } from "@/components/dashboard/ui";

type NavItem = {
  href: string;
  label: string;
  title: string;
  icon: IconName;
  roles: string[]; // roleCode yang diizinkan melihat menu ini
};

const ALL_TENANT_ROLES = [
  "SUPER_ADMIN",
  "CAMPAIGN_DIRECTOR",
  "CAMPAIGN_MANAGER",
  "FINANCE_APPROVER",
  "MANAJEMEN",
  "ADMIN_WILAYAH",
  "KOORDINATOR_WILAYAH",
  "SEKRETARIS_WILAYAH",
  "BENDAHARA_WILAYAH",
  "FIELD_SUPERVISOR",
  "OPERATOR",
  "AUDITOR",
  "DONOR",
];

const NAV: NavItem[] = [
  {
    href: "/dashboard/platform",
    label: "Panel Platform (Tenant)",
    title: "Manajemen Tenant & Organisasi",
    icon: "grid",
    roles: ["PLATFORM_OWNER", "PLATFORM_SUPPORT", "BILLING_ADMIN"],
  },
  {
    href: "/dashboard",
    label: "Dasbor Umum",
    title: "Dasbor Umum",
    icon: "grid",
    roles: ALL_TENANT_ROLES,
  },
  {
    href: "/dashboard/kampanye",
    label: "Kampanye & Wilayah",
    title: "Manajemen Kampanye 12 Tahap, Aktivitas & Approval",
    icon: "layers",
    roles: [
      "SUPER_ADMIN",
      "CAMPAIGN_DIRECTOR",
      "CAMPAIGN_MANAGER",
      "MANAJEMEN",
      "KOORDINATOR_WILAYAH",
      "FIELD_SUPERVISOR",
      "FINANCE_APPROVER",
      "OPERATOR",
      "AUDITOR",
      "DONOR",
    ],
  },
  {
    href: "/dashboard/organisasi",
    label: "Organisasi & Akses",
    title: "Manajemen Organisasi, Unit, User & Role",
    icon: "users",
    roles: ["SUPER_ADMIN", "ADMIN_WILAYAH"],
  },
  {
    href: "/dashboard/tim",
    label: "Manajemen Tim",
    title: "Manajemen Tim",
    icon: "users",
    roles: ["SUPER_ADMIN", "ADMIN_WILAYAH", "CAMPAIGN_MANAGER", "KOORDINATOR_WILAYAH", "SEKRETARIS_WILAYAH"],
  },
  {
    href: "/dashboard/sumber-daya",
    label: "Perencanaan Sumber Daya",
    title: "Perencanaan Sumber Daya",
    icon: "layers",
    roles: ["SUPER_ADMIN", "KOORDINATOR_WILAYAH", "SEKRETARIS_WILAYAH"],
  },
  {
    href: "/dashboard/anggaran",
    label: "Rancangan Anggaran",
    title: "Rancangan Anggaran",
    icon: "wallet",
    roles: ["SUPER_ADMIN", "CAMPAIGN_DIRECTOR", "FINANCE_APPROVER", "BENDAHARA_WILAYAH", "MANAJEMEN", "AUDITOR"],
  },
  {
    href: "/dashboard/database-bank",
    label: "Bank Data Warga",
    title: "Bank Data Warga & Pemilih",
    icon: "database",
    roles: ["SUPER_ADMIN", "SEKRETARIS_WILAYAH", "FIELD_SUPERVISOR"],
  },
  {
    href: "/dashboard/logistik",
    label: "Peta & Logistik Lapangan",
    title: "Peta & Logistik Lapangan",
    icon: "map",
    roles: ["SUPER_ADMIN", "KOORDINATOR_WILAYAH"],
  },
  {
    href: "/dashboard/laporan",
    label: "Pusat Laporan & Audit",
    title: "Pusat Laporan & Audit",
    icon: "file",
    roles: ["SUPER_ADMIN", "CAMPAIGN_DIRECTOR", "CAMPAIGN_MANAGER", "MANAJEMEN", "KOORDINATOR_WILAYAH", "SEKRETARIS_WILAYAH", "FIELD_SUPERVISOR", "OPERATOR", "AUDITOR"],
  },
];

export type ShellUser = {
  name: string;
  role: string;
  roleCode: string;
  initials: string;
  workspace: string;
  organizationId: string | null;
  isPlatformOwner: boolean;
  permissions?: string[];
};

const DEFAULT_USER: ShellUser = {
  name: "Memuat...",
  role: "Pengguna",
  roleCode: "OPERATOR",
  initials: "LP",
  workspace: "Lumbung+",
  organizationId: null,
  isPlatformOwner: false,
  permissions: [],
};

function makeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function DashboardShell({
  user: initialUser,
  children,
}: {
  user?: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<ShellUser>(initialUser || DEFAULT_USER);
  const [userLoaded, setUserLoaded] = useState(Boolean(initialUser));
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [notifCount, setNotifCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifItems, setNotifItems] = useState<
    Array<{
      id: string;
      priority: "HIGH" | "MEDIUM" | "INFO";
      fromRole: string;
      title: string;
      description: string;
      actionLabel: string;
      actionHref: string;
      count: number;
    }>
  >([]);

  async function refreshNotifications() {
    setNotifLoading(true);
    try {
      const r = await fetch("/api/backend/notifications");
      if (!r.ok) return;
      const nj = await r.json();
      if (nj?.success && nj.data) {
        if (typeof nj.data.unreadCount === "number") setNotifCount(nj.data.unreadCount);
        if (Array.isArray(nj.data.items)) setNotifItems(nj.data.items);
      }
    } finally {
      setNotifLoading(false);
    }
  }

  useEffect(() => {
    const handler = () => {
      refreshNotifications();
    };
    window.addEventListener("lumbung:refresh-notifications", handler);
    return () => window.removeEventListener("lumbung:refresh-notifications", handler);
  }, []);

  useEffect(() => {
    if (initialUser) return;
    let active = true;
    async function loadMe() {
      try {
        const res = await fetch("/api/backend/auth/me");
        if (res.status === 401 || res.status === 403) {
          await fetch("/api/auth/logout", { method: "POST" });
          window.location.assign("/login");
          return;
        }
        const json = await res.json();
        if (!active || !json?.success || !json?.data) return;
        const me = json.data;
        const platformRole = me.platformRole || "NONE";
        const isPlatformOwner = platformRole === "PLATFORM_OWNER" || Boolean(me.isPlatformOwner);
        const roleCode = me.role?.code || (platformRole !== "NONE" ? platformRole : "USER");
        const roleName = me.role?.name || (platformRole !== "NONE" ? platformRole : "Pengguna");

        setUser({
          name: me.fullName || me.email || "Pengguna",
          role: roleName,
          roleCode,
          initials: makeInitials(me.fullName || me.email || "LP"),
          workspace: me.organization?.name || "Lumbung+ Platform",
          organizationId: me.organizationId || null,
          isPlatformOwner,
          permissions: Array.isArray(me.permissions) ? me.permissions : [],
        });
        setUserLoaded(true);

        // Silent sliding session refresh: perpanjang cookie httpOnly 30 hari di background
        fetch("/api/auth/refresh", { method: "POST" }).catch(() => {});

        if (platformRole === "NONE") {
          fetch("/api/backend/notifications")
            .then((r) => (r.ok ? r.json() : null))
            .then((nj) => {
              if (active && nj?.success && nj.data) {
                if (typeof nj.data.unreadCount === "number") setNotifCount(nj.data.unreadCount);
                if (Array.isArray(nj.data.items)) setNotifItems(nj.data.items);
              }
            })
            .catch(() => {});
        }
      } catch {
        // Biarkan halaman tampil atau tunggu retry
      }
    }
    loadMe();
    return () => {
      active = false;
    };
  }, [initialUser]);

  const visibleNav = useMemo(
    () => NAV.filter((item) => item.roles.includes(user.roleCode)),
    [user.roleCode]
  );

  const matchedNav = NAV.find(
    (n) => pathname === n.href || (n.href !== "/dashboard" && pathname.startsWith(n.href + "/"))
  );
  const isAllowedRoute = !matchedNav || visibleNav.some((v) => v.href === matchedNav.href);
  const homeHref = visibleNav[0]?.href || "/dashboard";

  const active =
    visibleNav.find((n) => n.href === pathname) ??
    NAV.find((n) => n.href === pathname) ??
    visibleNav[0] ??
    NAV[0];

  const eyebrow = user.isPlatformOwner
    ? "PLATFORM GLOBAL · LINTAS TENANT"
    : `TENANT ISOLATED · ${user.organizationId?.slice(0, 8) || "ORG"}`;

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className="px-5 pt-6 pb-5">
        <Link
          href={user.isPlatformOwner ? "/dashboard/platform" : "/dashboard"}
          aria-label="Dasbor Lumbung+"
          onClick={() => setOpen(false)}
        >
          <LumbungLogo variant="light" />
        </Link>
      </div>

      <div className="px-4">
        <div className="rounded-lg border border-[#E5E7EB] px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <Eyebrow className="!text-[9px]">
              {user.isPlatformOwner ? "Scope Global" : "Organisasi (Tenant)"}
            </Eyebrow>
            <div className="mt-0.5 truncate text-[12.5px] font-medium text-[#1F2328]">
              {user.workspace}
            </div>
          </div>
          <Badge tone={user.isPlatformOwner ? "amber" : "green"}>
            {user.roleCode}
          </Badge>
        </div>
      </div>

      <nav aria-label="Menu utama" className="mt-6 px-4 flex-1 overflow-y-auto">
        <Eyebrow className="px-2 !text-[9px]">
          Menu Akses ({visibleNav.length})
        </Eyebrow>
        <ul className="mt-2 space-y-0.5">
          {visibleNav.map((item) => {
            const isActive = item.href === active.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] transition-colors ${
                    isActive
                      ? "bg-[#EEF0F3] text-[#1F2328] font-medium"
                      : "text-[#5B6574] hover:bg-[#F5F6F8] hover:text-[#1F2328]"
                  }`}
                >
                  <Icon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="px-4 pb-3">
        <div className="rounded-lg border border-[#E5E7EB] px-3 py-2.5 flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-[#5E9B78]" />
          <div>
            <div className="text-[11px] font-semibold text-[#1F2328]">
              Isolasi Tenant Aktif
            </div>
            <div className="text-[10px] text-[#8A94A0]">
              {user.isPlatformOwner
                ? "Mode Platform Owner"
                : `Org ID: ${user.organizationId?.slice(0, 13)}...`}
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#E5E7EB] px-4 py-3.5 flex items-center gap-3">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#34383D] text-[11px] font-semibold text-white">
          {user.initials}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] font-semibold text-[#1F2328]">
            {user.name}
          </div>
          <div className="truncate text-[10.5px] text-[#8A94A0]">{user.role}</div>
        </div>
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          aria-label="Keluar"
          title="Keluar"
          className="p-2 rounded-md text-[#6B7480] hover:bg-[#F1F2F4] hover:text-[#1F2328] transition-colors cursor-pointer disabled:opacity-50"
        >
          <Icon name="logout" size={16} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#1F2328] lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar desktop */}
      <aside className="hidden lg:block sticky top-0 h-screen border-r border-[#E5E7EB]">
        {sidebar}
      </aside>

      {/* Drawer mobile */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-[270px] max-w-[85%] shadow-xl">{sidebar}</div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setOpen(false)}
            className="flex-1 bg-black/40 cursor-pointer"
          />
        </div>
      )}

      <div className="min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-[#E5E7EB] px-4 sm:px-8 h-[72px] flex items-center gap-4">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
            className="lg:hidden p-2 -ml-2 text-[#1F2328] cursor-pointer"
          >
            <Icon name="menu" size={20} />
          </button>

          <div className="min-w-0">
            <Eyebrow className="!text-[9px]">{eyebrow}</Eyebrow>
            <h1 className="truncate text-[18px] font-medium tracking-[-0.02em] leading-tight">
              {active.title}
            </h1>
          </div>

          <div className="ml-auto flex items-center gap-3">
            {!user.isPlatformOwner && (
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(true);
                  refreshNotifications();
                }}
                aria-label="Buka notifikasi"
                title="Peringatan & Tindak Lanjut Lintas Role"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#1F2328] hover:bg-[#F4F5F7] transition-colors cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {notifCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#272B30] px-1 text-[10.5px] font-semibold text-white shadow-sm">
                    {notifCount}
                  </span>
                )}
              </button>
            )}
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3 py-1.5 text-[11.5px] text-[#4B525B]">
              Role: <strong className="text-[#1F2328]">{user.role}</strong>
            </span>
            {(user.isPlatformOwner ||
              user.permissions?.includes("*") ||
              user.permissions?.includes("reports:create")) && (
              <Link
                href={user.isPlatformOwner ? "/dashboard/platform" : "/dashboard/laporan"}
                className="hidden sm:inline-flex h-10 items-center gap-2 rounded-lg bg-[#64748B] px-4 text-[12px] font-semibold text-white hover:bg-[#566377] transition-colors"
              >
                <Icon name="plus" size={14} />
                {user.isPlatformOwner ? "Onboarding Tenant" : "Kirim Laporan"}
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8">
          {!userLoaded ? (
            <div className="rounded-xl border border-[#E5E7EB] bg-white p-8 text-center text-[13px] text-[#6B7480]">
              Memverifikasi hak akses halaman...
            </div>
          ) : !isAllowedRoute ? (
            <div className="mx-auto max-w-lg rounded-xl border border-[#E5E7EB] bg-white p-8 text-center space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B42318]">
                Akses Ditolak · 403
              </div>
              <h2 className="text-[18px] font-semibold text-[#1F2328]">
                Halaman Tidak Tersedia untuk Role Anda
              </h2>
              <p className="text-[13px] text-[#6B7480]">
                Akun Anda sedang aktif sebagai <strong>{user.role}</strong> ({user.roleCode}) dan
                tidak memiliki izin untuk mengakses route <code>{pathname}</code>.
              </p>
              <div className="pt-2">
                <Link
                  href={homeHref}
                  className="inline-flex h-9 items-center rounded-lg bg-[#272B30] px-4 text-[12px] font-semibold text-white hover:bg-[#1b1e22]"
                >
                  Kembali ke Halaman Utama
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Slide-Over Notification Drawer (Kanan) dengan transisi halus */}
      <div
        aria-hidden={!notifOpen}
        className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-200 ${
          notifOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        <button
          type="button"
          aria-label="Tutup panel notifikasi"
          onClick={() => setNotifOpen(false)}
          className="flex-1 bg-black/25 cursor-pointer"
        />
        <aside
          className={`w-[360px] max-w-[92vw] h-full bg-[#F4F5F7] border-l border-[#E5E7EB] shadow-2xl flex flex-col transform transition-transform duration-200 ease-out ${
            notifOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
            <div className="px-5 py-4 bg-white border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.12em] uppercase text-[#1F2328]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                  <span>Peringatan</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6B7480]">
                  <span className="h-2 w-2 rounded-full bg-[#5E9B78]" />
                  <span>Waktu Nyata</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={refreshNotifications}
                  disabled={notifLoading}
                  title="Muat ulang notifikasi"
                  className="p-2 rounded-lg text-[#6B7480] hover:bg-[#F1F5F9] hover:text-[#1F2328] cursor-pointer disabled:opacity-50"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <polyline points="21 3 21 9 15 9" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Tutup"
                  className="p-2 rounded-lg text-[#6B7480] hover:bg-[#F1F5F9] hover:text-[#1F2328] cursor-pointer"
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {notifLoading && notifItems.length === 0 ? (
                <p className="text-[12.5px] text-[#6B7480] text-center py-8">
                  Memuat peringatan...
                </p>
              ) : notifItems.length === 0 ? (
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 text-center text-[12.5px] text-[#6B7480]">
                  Tidak ada tugas, revisi, atau persetujuan yang menunggu tindakan Anda saat ini.
                </div>
              ) : (
                notifItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.actionHref}
                    onClick={() => setNotifOpen(false)}
                    className="block rounded-xl border border-[#E5E7EB] bg-white p-4 hover:border-[#64748B] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#1F2328]">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.priority === "HIGH"
                              ? "bg-[#B45309]"
                              : item.priority === "MEDIUM"
                              ? "bg-[#64748B]"
                              : "bg-[#5E9B78]"
                          }`}
                        />
                        {item.fromRole}
                      </span>
                      <span className="text-[#8A94A0]">Tersinkron</span>
                    </div>
                    <div className="mt-1.5 text-[13.5px] font-semibold text-[#1F2328]">
                      {item.title}
                    </div>
                    <p className="mt-1 text-[12px] text-[#6B7480] leading-relaxed">
                      {item.description}
                    </p>
                    <div className="mt-2.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#272B30]">
                      <span>{item.actionLabel}</span>
                      <span>→</span>
                    </div>
                  </Link>
                ))
              )}
            </div>

            <div className="px-5 py-3 bg-white border-t border-[#E5E7EB] text-center text-[11px] text-[#8A94A0]">
              Notifikasi tersinkron waktu nyata per role &amp; unit
            </div>
          </aside>
      </div>
    </div>
  );
}
