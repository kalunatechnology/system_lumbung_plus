const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

// --- ROLES ---
async function listRoles(organizationId) {
  return prisma.role.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { users: true } } },
  });
}

async function createRole(organizationId, actorId, payload) {
  const role = await prisma.role.create({
    data: {
      organizationId,
      code: payload.code.toUpperCase(),
      name: payload.name,
      permissions: payload.permissions,
    },
  });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'CREATE_ROLE',
    entityName: 'roles',
    entityId: role.id,
    metadata: { code: role.code },
  });
  return role;
}

async function updateRole(organizationId, actorId, id, payload) {
  const existing = await prisma.role.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Role tidak ditemukan', 404);

  const role = await prisma.role.update({
    where: { id },
    data: payload,
  });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_ROLE',
    entityName: 'roles',
    entityId: role.id,
    metadata: payload,
  });
  return role;
}

// --- ORG UNITS ---
async function listUnits(organizationId) {
  return prisma.orgUnit.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'asc' },
    include: {
      parent: { select: { id: true, code: true, name: true } },
      _count: { select: { users: true, children: true } },
    },
  });
}

async function createUnit(organizationId, actorId, payload) {
  if (payload.parentId) {
    const parent = await prisma.orgUnit.findFirst({
      where: { id: payload.parentId, organizationId },
    });
    if (!parent) throw new AppError('Parent unit tidak ditemukan di organisasi ini', 404);
  }

  const unit = await prisma.orgUnit.create({
    data: {
      organizationId,
      parentId: payload.parentId || null,
      code: payload.code.toUpperCase(),
      name: payload.name,
      unitType: payload.unitType.toUpperCase(),
    },
  });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'CREATE_UNIT',
    entityName: 'org_units',
    entityId: unit.id,
    metadata: { code: unit.code, name: unit.name },
  });
  return unit;
}

async function updateUnit(organizationId, actorId, id, payload) {
  const existing = await prisma.orgUnit.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Unit tidak ditemukan', 404);

  if (payload.parentId) {
    if (payload.parentId === id) throw new AppError('Unit tidak dapat menjadi parent dirinya sendiri', 400);
    const parent = await prisma.orgUnit.findFirst({
      where: { id: payload.parentId, organizationId },
    });
    if (!parent) throw new AppError('Parent unit tidak ditemukan di organisasi ini', 404);
  }

  const unit = await prisma.orgUnit.update({
    where: { id },
    data: payload,
  });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_UNIT',
    entityName: 'org_units',
    entityId: unit.id,
    metadata: payload,
  });
  return unit;
}

// --- USERS ---
async function listUsers(organizationId) {
  return prisma.user.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      fullName: true,
      isActive: true,
      roleId: true,
      unitId: true,
      role: { select: { id: true, code: true, name: true } },
      unit: { select: { id: true, code: true, name: true } },
      createdAt: true,
    },
  });
}

async function createUser(organizationId, actorId, payload) {
  const role = await prisma.role.findFirst({ where: { id: payload.roleId, organizationId } });
  if (!role) throw new AppError('Role tidak ditemukan di organisasi ini', 404);

  if (payload.unitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  const passwordHash = await bcrypt.hash(payload.password, 10);
  const user = await prisma.user.create({
    data: {
      organizationId,
      roleId: payload.roleId,
      unitId: payload.unitId || null,
      email: payload.email,
      passwordHash,
      fullName: payload.fullName,
      isActive: payload.isActive ?? true,
      isPlatformOwner: false,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      isActive: true,
      roleId: true,
      unitId: true,
      role: true,
      unit: true,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'CREATE_USER',
    entityName: 'users',
    entityId: user.id,
    metadata: { email: user.email, roleCode: role.code },
  });
  return user;
}

async function updateUser(organizationId, actorId, id, payload) {
  const existing = await prisma.user.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('User tidak ditemukan', 404);

  if (payload.roleId) {
    const role = await prisma.role.findFirst({ where: { id: payload.roleId, organizationId } });
    if (!role) throw new AppError('Role tidak ditemukan di organisasi ini', 404);
  }
  if (payload.unitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  const data = { ...payload };
  if (payload.password) {
    data.passwordHash = await bcrypt.hash(payload.password, 10);
    delete data.password;
  }

  const user = await prisma.user.update({
    where: { id },
    data,
    select: {
      id: true,
      email: true,
      fullName: true,
      isActive: true,
      roleId: true,
      unitId: true,
      role: true,
      unit: true,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_USER',
    entityName: 'users',
    entityId: user.id,
    metadata: { isActive: user.isActive, roleId: user.roleId, unitId: user.unitId },
  });
  return user;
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
