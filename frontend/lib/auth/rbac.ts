export type RbacRoleSummary = {
  id: string;
  code: string;
  name: string;
  scopeLevel?: "ORG" | "UNIT_TREE" | "UNIT" | "OWN";
  allowPii?: boolean;
  isExternal?: boolean;
  isPrimary?: boolean;
  permissions?: string[];
};

export type RbacUnitScopeSummary = {
  unitId: string;
  unitCode?: string;
  unitName?: string;
  unitPath?: string;
  roleId?: string | null;
  includeChildren?: boolean;
  isPrimary?: boolean;
};

export function hasPermission(
  permissions: string[] | undefined | null,
  ...required: string[]
): boolean {
  const perms = Array.isArray(permissions) ? permissions : [];
  if (perms.includes("*")) return true;
  if (required.length === 0) return false;
  return required.some((p) => perms.includes(p));
}

export function isPrivilegedRole(role: {
  code?: string;
  permissions?: string[];
}): boolean {
  const perms = Array.isArray(role?.permissions) ? role.permissions : [];
  return (
    perms.includes("*") ||
    perms.includes("roles:manage") ||
    role?.code === "SUPER_ADMIN"
  );
}

export function isPlatformStaffRole(platformRole?: string | null): boolean {
  return Boolean(platformRole && platformRole !== "NONE");
}
