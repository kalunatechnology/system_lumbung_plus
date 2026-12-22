const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

const SCOPE_RANK = { ORG: 4, UNIT_TREE: 3, UNIT: 2, OWN: 1 };

function buildUserContextPayload(user, activeRoleId = null, activeUnitId = null) {
  const now = new Date();
  const validUserRoles = (user.userRoles || []).filter(
    (ur) => !ur.expiresAt || ur.expiresAt > now
  );

  // Single Active Context: jika activeRoleId tidak dikirim, kunci ke role utama (isPrimary) atau role pertama
  const defaultRoleEntry =
    validUserRoles.find((ur) => ur.isPrimary) || validUserRoles[0] || null;
  const effectiveRoleId = activeRoleId || defaultRoleEntry?.roleId || null;

  const selectedRoles = effectiveRoleId
    ? validUserRoles.filter((ur) => ur.roleId === effectiveRoleId)
    : [];

  const permSet = new Set();
  let effectiveScopeLevel = 'OWN';
  let bestRank = 0;
  let allowPii = false;

  for (const ur of selectedRoles) {
    const perms = Array.isArray(ur.role?.permissions) ? ur.role.permissions : [];
    for (const p of perms) permSet.add(p);
    const scope = ur.scopeOverride || ur.role?.scopeLevel || 'OWN';
    const rank = SCOPE_RANK[scope] || 0;
    if (rank > bestRank) {
      bestRank = rank;
      effectiveScopeLevel = scope;
    }
    if (ur.role?.allowPii) allowPii = true;
  }

  const roles = validUserRoles.map((ur) => ({
    id: ur.role.id,
    code: ur.role.code,
    name: ur.role.name,
    scopeLevel: ur.scopeOverride || ur.role.scopeLevel,
    allowPii: ur.role.allowPii,
    isExternal: ur.role.isExternal,
    isPrimary: ur.isPrimary,
  }));

  const unitScopes = (user.userUnitScopes || []).map((us) => ({
    unitId: us.unitId,
    unitCode: us.unit?.code,
    unitName: us.unit?.name,
    unitPath: us.unit?.path,
    roleId: us.roleId,
    includeChildren: us.includeChildren,
    isPrimary: us.isPrimary,
  }));

  const primaryRole =
    (activeRoleId ? roles.find((r) => r.id === activeRoleId) : null) ||
    roles.find((r) => r.isPrimary) ||
    roles[0] ||
    null;

  const primaryUnitScope =
    (activeUnitId ? unitScopes.find((u) => u.unitId === activeUnitId) : null) ||
    unitScopes.find((u) => u.isPrimary) ||
    unitScopes[0] ||
    null;

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    platformRole: user.platformRole,
    isPlatformOwner: user.platformRole === 'PLATFORM_OWNER',
    organizationId: user.organizationId,
    organization: user.organization,
    role: primaryRole,
    unit: primaryUnitScope
      ? { id: primaryUnitScope.unitId, code: primaryUnitScope.unitCode, name: primaryUnitScope.unitName }
      : null,
    roles,
    unitScopes,
    permissions: Array.from(permSet),
    effectiveScopeLevel,
    allowPii,
  };
}

function signAuthToken(user, { activeRoleId = null, activeUnitId = null, impersonationSessionId = null } = {}) {
  return jwt.sign(
    {
      userId: user.id,
      organizationId: user.organizationId,
      platformRole: user.platformRole,
      activeRoleId,
      activeUnitId,
      impersonationSessionId,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function login({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      organization: true,
      userRoles: { include: { role: true } },
      userUnitScopes: { include: { unit: true, role: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError('Email atau password salah', 401);
  }

  if (user.expiresAt && user.expiresAt <= new Date()) {
    throw new AppError('Masa berlaku akun telah berakhir', 401);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Email atau password salah', 401);
  }

  if (user.platformRole === 'NONE' && user.organization?.status === 'SUSPENDED') {
    throw new AppError('Organisasi Anda sedang dinonaktifkan (SUSPENDED)', 403);
  }

  const token = signAuthToken(user);

  await recordAuditLog({
    organizationId: user.organizationId,
    actorId: user.id,
    action: 'LOGIN',
    entityName: 'users',
    entityId: user.id,
  });

  return {
    token,
    user: buildUserContextPayload(user),
  };
}

async function getProfile(userId, activeRoleId = null, activeUnitId = null) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      userRoles: { include: { role: true } },
      userUnitScopes: { include: { unit: true, role: true } },
    },
  });

  if (!user) {
    throw new AppError('User tidak ditemukan', 404);
  }

  return buildUserContextPayload(user, activeRoleId, activeUnitId);
}

async function switchContext(userId, { roleId, unitId }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      userRoles: { include: { role: true } },
      userUnitScopes: { include: { unit: true, role: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError('User tidak ditemukan atau tidak aktif', 401);
  }

  const now = new Date();
  if (roleId) {
    const ownsRole = (user.userRoles || []).some(
      (ur) => ur.roleId === roleId && (!ur.expiresAt || ur.expiresAt > now)
    );
    if (!ownsRole) {
      throw new AppError('Role tujuan tidak dimiliki atau sudah kedaluwarsa', 403);
    }
  }

  if (unitId) {
    const ownsUnit = (user.userUnitScopes || []).some(
      (us) => us.unitId === unitId && (!us.roleId || !roleId || us.roleId === roleId)
    );
    if (!ownsUnit) {
      throw new AppError('Unit tujuan tidak termasuk dalam cakupan akses role Anda', 403);
    }
  }

  const token = signAuthToken(user, {
    activeRoleId: roleId || null,
    activeUnitId: unitId || null,
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorId: user.id,
    action: 'SWITCH_CONTEXT',
    entityName: 'users',
    entityId: user.id,
    metadata: { roleId: roleId || null, unitId: unitId || null },
  });

  return {
    token,
    user: buildUserContextPayload(user, roleId || null, unitId || null),
  };
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('User tidak ditemukan', 404);
  }

  const match = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!match) {
    throw new AppError('Password saat ini tidak sesuai', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorId: user.id,
    action: 'CHANGE_PASSWORD',
    entityName: 'users',
    entityId: user.id,
  });
}

async function refreshSession(userId, { activeRoleId = null, activeUnitId = null, impersonationSessionId = null } = {}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      organization: true,
      userRoles: { include: { role: true } },
      userUnitScopes: { include: { unit: true, role: true } },
    },
  });

  if (!user || !user.isActive) {
    throw new AppError('Akun tidak ditemukan atau tidak aktif', 401);
  }
  if (user.expiresAt && user.expiresAt <= new Date()) {
    throw new AppError('Masa berlaku akun telah berakhir', 401);
  }
  if (user.platformRole === 'NONE' && user.organization?.status === 'SUSPENDED') {
    throw new AppError('Organisasi Anda sedang dinonaktifkan (SUSPENDED)', 403);
  }

  const token = signAuthToken(user, { activeRoleId, activeUnitId, impersonationSessionId });
  return {
    token,
    user: buildUserContextPayload(user, activeRoleId, activeUnitId),
  };
}

module.exports = { login, getProfile, switchContext, changePassword, refreshSession, signAuthToken };
