const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const {
  buildScopeFilter,
  assertUnitAccess,
  enforceOrgQuota,
} = require('../../utils/accessControl');

function isWildcardActor(actor) {
  return Array.isArray(actor?.permissions) && actor.permissions.includes('*');
}

function isPrivilegedRole(role) {
  const perms = Array.isArray(role?.permissions) ? role.permissions : [];
  return perms.includes('*') || perms.includes('roles:manage');
}

// --- ROLES ---
async function listRoles(organizationId) {
  return prisma.role.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { userRoles: true } } },
  });
}

async function createRole(organizationId, actor, payload) {
  const role = await prisma.role.create({
    data: {
      organizationId,
      code: payload.code.toUpperCase(),
      name: payload.name,
      scopeLevel: payload.scopeLevel || 'UNIT',
      isSystem: false,
      isExternal: Boolean(payload.isExternal),
      allowPii: Boolean(payload.allowPii),
      permissions: payload.permissions || [],
    },
  });
  await recordAuditLog({
    organizationId,
    actorId: actor.id,
    action: 'CREATE_ROLE',
    entityName: 'roles',
    entityId: role.id,
    metadata: { code: role.code, scopeLevel: role.scopeLevel },
  });
  return role;
}

async function updateRole(organizationId, actor, id, payload) {
  const existing = await prisma.role.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Role tidak ditemukan', 404);

  if (existing.isSystem && !isWildcardActor(actor)) {
    throw new AppError('Role sistem hanya dapat diubah oleh pemilik wildcard (*)', 403);
  }

  const role = await prisma.role.update({
    where: { id },
    data: payload,
  });
  await recordAuditLog({
    organizationId,
    actorId: actor.id,
    action: 'UPDATE_ROLE',
    entityName: 'roles',
    entityId: role.id,
    metadata: payload,
  });
  return role;
}

// --- ORG UNITS (Materialized Path & Depth) ---
async function listUnits(organizationId, user) {
  const scopeFilter =
    user?.effectiveScopeLevel === 'ORG'
      ? {}
      : { id: { in: user?.allowedUnitIds || [] } };

  return prisma.orgUnit.findMany({
    where: { organizationId, ...scopeFilter },
    orderBy: [{ depth: 'asc' }, { createdAt: 'asc' }],
    include: {
      parent: { select: { id: true, code: true, name: true } },
      _count: { select: { userUnitScopes: true, children: true } },
    },
  });
}

async function createUnit(organizationId, actor, payload) {
  await enforceOrgQuota(organizationId, 'maxUnits', 1);

  const upperCode = payload.code.toUpperCase();
  let path = `/${upperCode}/`;
  let depth = 0;

  if (payload.parentId) {
    assertUnitAccess(actor, payload.parentId);
    const parent = await prisma.orgUnit.findFirst({
      where: { id: payload.parentId, organizationId },
    });
    if (!parent) throw new AppError('Parent unit tidak ditemukan di organisasi ini', 404);
    path = `${parent.path}${upperCode}/`;
    depth = parent.depth + 1;
  } else if (actor.effectiveScopeLevel !== 'ORG') {
    throw new AppError('Admin wilayah hanya dapat membuat sub-unit di bawah unit cakupannya', 403);
  }

  const unit = await prisma.orgUnit.create({
    data: {
      organizationId,
      parentId: payload.parentId || null,
      code: upperCode,
      name: payload.name,
      unitType: payload.unitType.toUpperCase(),
      path,
      depth,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: actor.id,
    action: 'CREATE_UNIT',
    entityName: 'org_units',
    entityId: unit.id,
    metadata: { code: unit.code, path: unit.path, depth: unit.depth },
  });
  return unit;
}

async function updateUnit(organizationId, actor, id, payload) {
  assertUnitAccess(actor, id);
  const existing = await prisma.orgUnit.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Unit tidak ditemukan', 404);

  if (payload.parentId === id) {
    throw new AppError('Unit tidak dapat menjadi parent dirinya sendiri', 400);
  }

  let newPath = existing.path;
  let newDepth = existing.depth;

  if (payload.parentId !== undefined && payload.parentId !== existing.parentId) {
    if (payload.parentId) {
      assertUnitAccess(actor, payload.parentId);
      const parent = await prisma.orgUnit.findFirst({
        where: { id: payload.parentId, organizationId },
      });
      if (!parent) throw new AppError('Parent unit tidak ditemukan di organisasi ini', 404);
      if (parent.path.startsWith(existing.path)) {
        throw new AppError('Tidak dapat memindahkan unit ke dalam turunannya sendiri', 400);
      }
      newPath = `${parent.path}${existing.code}/`;
      newDepth = parent.depth + 1;
    } else {
      newPath = `/${existing.code}/`;
      newDepth = 0;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const unit = await tx.orgUnit.update({
      where: { id },
      data: {
        ...payload,
        path: newPath,
        depth: newDepth,
      },
    });

    if (newPath !== existing.path) {
      const descendants = await tx.orgUnit.findMany({
        where: {
          organizationId,
          path: { startsWith: existing.path },
          NOT: { id },
        },
      });
      const depthDelta = newDepth - existing.depth;
      for (const child of descendants) {
        const updatedChildPath = newPath + child.path.slice(existing.path.length);
        await tx.orgUnit.update({
          where: { id: child.id },
          data: {
            path: updatedChildPath,
            depth: child.depth + depthDelta,
          },
        });
      }
    }

    return unit;
  });

  await recordAuditLog({
    organizationId,
    actorId: actor.id,
    action: 'UPDATE_UNIT',
    entityName: 'org_units',
    entityId: updated.id,
    metadata: { ...payload, path: updated.path },
  });
  return updated;
}

// --- USERS (Multi-Role & Multi-Unit + Privilege Escalation Guard) ---
function formatUserRow(u) {
  const primaryRole =
    (u.userRoles || []).find((ur) => ur.isPrimary)?.role || u.userRoles?.[0]?.role || null;
  const primaryUnit =
    (u.userUnitScopes || []).find((us) => us.isPrimary)?.unit || u.userUnitScopes?.[0]?.unit || null;

  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    isActive: u.isActive,
    expiresAt: u.expiresAt,
    createdAt: u.createdAt,
    roleId: primaryRole?.id || null,
    unitId: primaryUnit?.id || null,
    role: primaryRole ? { id: primaryRole.id, code: primaryRole.code, name: primaryRole.name } : null,
    unit: primaryUnit ? { id: primaryUnit.id, code: primaryUnit.code, name: primaryUnit.name } : null,
    userRoles: u.userRoles || [],
    userUnitScopes: u.userUnitScopes || [],
  };
}

async function listUsers(organizationId, user) {
  const scope = user?.effectiveScopeLevel || 'OWN';
  const where = { organizationId };

  if (scope === 'UNIT_TREE' || scope === 'UNIT') {
    where.userUnitScopes = {
      some: { unitId: { in: user.allowedUnitIds || [] } },
    };
  } else if (scope === 'OWN') {
    where.id = user.id;
  }

  const rows = await prisma.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      fullName: true,
      isActive: true,
      expiresAt: true,
      createdAt: true,
      userRoles: {
        include: { role: { select: { id: true, code: true, name: true, scopeLevel: true } } },
      },
      userUnitScopes: {
        include: { unit: { select: { id: true, code: true, name: true, path: true } } },
      },
    },
  });

  return rows.map(formatUserRow);
}

async function validateRoleAssignments(organizationId, actor, roleAssignments) {
  if (!roleAssignments || roleAssignments.length === 0) {
    throw new AppError('Minimal satu role wajib diberikan kepada user', 400);
  }
  const roleIds = roleAssignments.map((r) => r.roleId);
  const foundRoles = await prisma.role.findMany({
    where: { organizationId, id: { in: roleIds } },
  });
  if (foundRoles.length !== new Set(roleIds).size) {
    throw new AppError('Satu atau lebih role tidak ditemukan di organisasi ini', 404);
  }

  if (!isWildcardActor(actor)) {
    const actorIsOrg = actor?.effectiveScopeLevel === 'ORG';
    for (const r of foundRoles) {
      if (isPrivilegedRole(r)) {
        throw new AppError(
          `Privilege escalation ditolak: Anda tidak berhak memberikan role ${r.code}`,
          403
        );
      }
      if (!actorIsOrg && r.scopeLevel === 'ORG') {
        throw new AppError(
          `Akses kawasan ditolak: Anda tidak berhak memberikan role tingkat Pusat/Organisasi (${r.code})`,
          403
        );
      }
    }
  }
}

async function validateUnitScopeAssignments(organizationId, actor, unitScopes) {
  if (!unitScopes || unitScopes.length === 0) {
    if (actor?.effectiveScopeLevel !== 'ORG') {
      throw new AppError('Admin wilayah wajib menempatkan user ke unit di dalam cakupannya', 403);
    }
    return;
  }
  const unitIds = unitScopes.map((u) => u.unitId);
  const foundUnits = await prisma.orgUnit.findMany({
    where: { organizationId, id: { in: unitIds } },
  });
  if (foundUnits.length !== new Set(unitIds).size) {
    throw new AppError('Satu atau lebih unit tidak ditemukan di organisasi ini', 404);
  }
  for (const uid of unitIds) {
    assertUnitAccess(actor, uid);
  }
}

async function createUser(organizationId, actor, payload) {
  await enforceOrgQuota(organizationId, 'maxUsers', 1);

  const roleAssignments =
    payload.roles && payload.roles.length > 0
      ? payload.roles
      : payload.roleId
      ? [{ roleId: payload.roleId, isPrimary: true }]
      : [];

  const unitScopes =
    payload.unitScopes && payload.unitScopes.length > 0
      ? payload.unitScopes
      : payload.unitId
      ? [{ unitId: payload.unitId, roleId: roleAssignments[0]?.roleId || null, includeChildren: true, isPrimary: true }]
      : [];

  await validateRoleAssignments(organizationId, actor, roleAssignments);
  await validateUnitScopeAssignments(organizationId, actor, unitScopes);

  const passwordHash = await bcrypt.hash(payload.password, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        organizationId,
        email: payload.email,
        passwordHash,
        fullName: payload.fullName,
        platformRole: 'NONE',
        isActive: payload.isActive ?? true,
        expiresAt: payload.expiresAt ? new Date(payload.expiresAt) : null,
      },
    });

    for (let i = 0; i < roleAssignments.length; i += 1) {
      const ra = roleAssignments[i];
      await tx.userRole.create({
        data: {
          organizationId,
          userId: user.id,
          roleId: ra.roleId,
          scopeOverride: ra.scopeOverride || null,
          isPrimary: ra.isPrimary ?? i === 0,
          expiresAt: ra.expiresAt ? new Date(ra.expiresAt) : null,
        },
      });
    }

    for (let i = 0; i < unitScopes.length; i += 1) {
      const us = unitScopes[i];
      await tx.userUnitScope.create({
        data: {
          organizationId,
          userId: user.id,
          unitId: us.unitId,
          roleId: us.roleId || null,
          includeChildren: us.includeChildren ?? true,
          isPrimary: us.isPrimary ?? i === 0,
        },
      });
    }

    return tx.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        expiresAt: true,
        createdAt: true,
        userRoles: { include: { role: { select: { id: true, code: true, name: true } } } },
        userUnitScopes: { include: { unit: { select: { id: true, code: true, name: true } } } },
      },
    });
  });

  await recordAuditLog({
    organizationId,
    actorId: actor.id,
    action: 'CREATE_USER',
    entityName: 'users',
    entityId: created.id,
    metadata: { email: created.email },
  });

  return formatUserRow(created);
}

async function updateUser(organizationId, actor, id, payload) {
  const existing = await prisma.user.findFirst({
    where: { id, organizationId },
    include: { userRoles: { include: { role: true } }, userUnitScopes: true },
  });
  if (!existing) throw new AppError('User tidak ditemukan', 404);

  if (!isWildcardActor(actor)) {
    const targetHasWildcard = existing.userRoles.some((ur) =>
      Array.isArray(ur.role?.permissions) && ur.role.permissions.includes('*')
    );
    if (targetHasWildcard) {
      throw new AppError('Privilege escalation ditolak: tidak dapat mengubah akun pemilik wildcard (*)', 403);
    }
    if (actor?.effectiveScopeLevel !== 'ORG') {
      const targetIsOrgRole = existing.userRoles.some((ur) => ur.role?.scopeLevel === 'ORG');
      if (targetIsOrgRole) {
        throw new AppError('Akses kawasan ditolak: tidak dapat mengubah akun tingkat Pusat/Organisasi', 403);
      }
      const allowedSet = new Set(actor?.allowedUnitIds || []);
      const inActorScope = existing.userUnitScopes.some((us) => allowedSet.has(us.unitId));
      if (!inActorScope) {
        throw new AppError('Akses kawasan ditolak: user berada di luar unit cakupan Anda', 403);
      }
    }
  }

  const roleAssignments =
    payload.roles !== undefined
      ? payload.roles
      : payload.roleId
      ? [{ roleId: payload.roleId, isPrimary: true }]
      : null;

  const unitScopes =
    payload.unitScopes !== undefined
      ? payload.unitScopes
      : payload.unitId !== undefined
      ? payload.unitId
        ? [{ unitId: payload.unitId, includeChildren: true, isPrimary: true }]
        : []
      : null;

  if (roleAssignments !== null) {
    await validateRoleAssignments(organizationId, actor, roleAssignments);
  }
  if (unitScopes !== null) {
    await validateUnitScopeAssignments(organizationId, actor, unitScopes);
  }

  const userUpdateData = {};
  if (payload.fullName !== undefined) userUpdateData.fullName = payload.fullName;
  if (payload.isActive !== undefined) userUpdateData.isActive = payload.isActive;
  if (payload.expiresAt !== undefined) {
    userUpdateData.expiresAt = payload.expiresAt ? new Date(payload.expiresAt) : null;
  }
  if (payload.password) {
    userUpdateData.passwordHash = await bcrypt.hash(payload.password, 10);
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(userUpdateData).length > 0) {
      await tx.user.update({ where: { id }, data: userUpdateData });
    }

    if (roleAssignments !== null) {
      await tx.userRole.deleteMany({ where: { organizationId, userId: id } });
      for (let i = 0; i < roleAssignments.length; i += 1) {
        const ra = roleAssignments[i];
        await tx.userRole.create({
          data: {
            organizationId,
            userId: id,
            roleId: ra.roleId,
            scopeOverride: ra.scopeOverride || null,
            isPrimary: ra.isPrimary ?? i === 0,
            expiresAt: ra.expiresAt ? new Date(ra.expiresAt) : null,
          },
        });
      }
    }

    if (unitScopes !== null) {
      await tx.userUnitScope.deleteMany({ where: { organizationId, userId: id } });
      for (let i = 0; i < unitScopes.length; i += 1) {
        const us = unitScopes[i];
        await tx.userUnitScope.create({
          data: {
            organizationId,
            userId: id,
            unitId: us.unitId,
            roleId: us.roleId || null,
            includeChildren: us.includeChildren ?? true,
            isPrimary: us.isPrimary ?? i === 0,
          },
        });
      }
    }

    return tx.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        expiresAt: true,
        createdAt: true,
        userRoles: { include: { role: { select: { id: true, code: true, name: true } } } },
        userUnitScopes: { include: { unit: { select: { id: true, code: true, name: true } } } },
      },
    });
  });

  await recordAuditLog({
    organizationId,
    actorId: actor.id,
    action: 'UPDATE_USER',
    entityName: 'users',
    entityId: updated.id,
    metadata: { isActive: updated.isActive },
  });

  return formatUserRow(updated);
}

// --- ORG AUDIT TRAIL ---
async function listOrgAuditLogs(organizationId, { limit = 100 } = {}) {
  const take = Math.min(Number(limit) || 100, 500);
  return prisma.auditLog.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      actor: { select: { id: true, fullName: true, email: true } },
      impersonator: { select: { id: true, fullName: true, email: true, platformRole: true } },
    },
  });
}

module.exports = {
  listRoles,
  createRole,
  updateRole,
  listUnits,
  createUnit,
  updateUnit,
  listUsers,
  createUser,
  updateUser,
  listOrgAuditLogs,
};
