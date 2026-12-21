import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { backendFetch } from "@/lib/api/backend";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  roleCode: string;
  initials: string;
  workspace: string;
  organizationId: string | null;
  unitId: string | null;
  isPlatformOwner: boolean;
};

type BackendUserMe = {
  id: string;
  email: string;
  fullName: string;
  isPlatformOwner: boolean;
  organizationId: string | null;
  unitId: string | null;
  organization?: { name: string; code: string } | null;
  role?: { name: string; code: string } | null;
  unit?: { name: string; code: string } | null;
};

function makeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Mengambil user aktif dari Backend Express (/api/auth/me) menggunakan JWT di httpOnly cookie.
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) redirect("/login");

  const me = await backendFetch<BackendUserMe>("/api/auth/me", { token });
  if (!me) redirect("/login");

  return {
    id: me.id,
    name: me.fullName,
    email: me.email,
    role: me.role?.name || (me.isPlatformOwner ? "Platform Owner" : "Pengguna"),
    roleCode: me.role?.code || (me.isPlatformOwner ? "PLATFORM_OWNER" : "USER"),
    initials: makeInitials(me.fullName),
    workspace: me.organization?.name || "Lumbung+ Platform",
    organizationId: me.organizationId,
    unitId: me.unitId,
    isPlatformOwner: me.isPlatformOwner,
  };
}
