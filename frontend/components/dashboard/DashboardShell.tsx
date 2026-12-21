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
  "ADMINISTRATOR",
  "ADMIN_WILAYAH",
  "BENDAHARA",
  "PIC_LOGISTIK",
  "DATA_VERIFIER",
  "MANAJEMEN",
  "KOORDINATOR_WILAYAH",
  "KOORDINATOR",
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
    href: "/dashboard/organisasi",
    label: "Organisasi & Akses",
    title: "Manajemen Organisasi, Unit, User & Role",
    icon: "users",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "ADMIN_WILAYAH"],
  },
  {
    href: "/dashboard/tim",
    label: "Manajemen Tim",
    title: "Manajemen Tim",
    icon: "users",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "ADMIN_WILAYAH", "KOORDINATOR_WILAYAH", "KOORDINATOR", "MANAJEMEN"],
  },
  {
    href: "/dashboard/sumber-daya",
    label: "Perencanaan Sumber Daya",
    title: "Perencanaan Sumber Daya",
    icon: "layers",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "ADMIN_WILAYAH", "PIC_LOGISTIK", "KOORDINATOR_WILAYAH", "KOORDINATOR"],
  },
  {
    href: "/dashboard/anggaran",
    label: "Rancangan Anggaran",
    title: "Rancangan Anggaran",
    icon: "wallet",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "BENDAHARA", "MANAJEMEN", "AUDITOR"],
  },
  {
    href: "/dashboard/database-bank",
    label: "Database Bank",
    title: "Database Bank",
    icon: "database",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "ADMIN_WILAYAH", "DATA_VERIFIER", "KOORDINATOR_WILAYAH", "KOORDINATOR", "OPERATOR"],
  },
  {
    href: "/dashboard/logistik",
    label: "Peta & Logistik Lapangan",
    title: "Peta & Logistik Lapangan",
    icon: "map",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "ADMIN_WILAYAH", "PIC_LOGISTIK", "KOORDINATOR_WILAYAH", "KOORDINATOR", "MANAJEMEN"],
  },
  {
    href: "/dashboard/laporan",
    label: "Pusat Laporan & Audit",
    title: "Pusat Laporan & Audit",
    icon: "file",
    roles: ["SUPER_ADMIN", "ADMINISTRATOR", "MANAJEMEN", "KOORDINATOR_WILAYAH", "KOORDINATOR", "OPERATOR", "AUDITOR"],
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
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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

        // Silent sliding session refresh: perpanjang cookie httpOnly 30 hari di background
        fetch("/api/auth/refresh", { method: "POST" }).catch(() => {});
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

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
