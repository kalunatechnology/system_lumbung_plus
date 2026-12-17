const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

const DEFAULT_TENANT_ROLES = [
  { code: 'SUPER_ADMIN', name: 'Super Admin', permissions: ['*'] },
  {
    code: 'ADMINISTRATOR',
    name: 'Administrator',
    permissions: ['units:manage', 'users:manage', 'data:manage', 'events:manage', 'resources:manage', 'dashboard:read'],
  },
  {
    code: 'MANAJEMEN',
    name: 'Manajemen',
    permissions: ['dashboard:read', 'analytics:read', 'analytics:export', 'communications:read', 'communications:create', 'reports:read'],
  },
  {
    code: 'KOORDINATOR',
    name: 'Koordinator',
    permissions: ['data:read', 'tasks:manage', 'events:manage', 'resources:manage', 'reports:read', 'reports:verify', 'communications:read', 'communications:create'],
  },
  {
    code: 'OPERATOR',
    name: 'Operator',
    permissions: ['data:read', 'tasks:read_own', 'tasks:update_own', 'reports:create', 'reports:read_own', 'reports:update_own', 'communications:read'],
  },
];

async function listOrganizations() {
  return prisma.organization.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { users: true, orgUnits: true, fieldReports: true },
      },
    },
  });
}

async function getOrganizationById(id) {
  const org = await prisma.organization.findUnique({
    where: { id },
    include: {
      roles: true,
      orgUnits: true,
      _count: {
        select: { users: true, tasks: true, events: true, fieldReports: true },
      },
    },
  });
  if (!org) {
    throw new AppError('Organisasi tidak ditemukan', 404);
  }
  return org;
}

async function onboardOrganization(actorId, payload) {
  const passwordHash = await bcrypt.hash(payload.adminPassword, 10);

  const result = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        code: payload.code.toUpperCase(),
        name: payload.name,
        status: payload.status || 'ACTIVE',
      },
    });

    let superAdminRole = null;
    for (const r of DEFAULT_TENANT_ROLES) {
      const createdRole = await tx.role.create({
        data: {
          organizationId: org.id,
          code: r.code,
          name: r.name,
          permissions: r.permissions,
        },
      });
      if (r.code === 'SUPER_ADMIN') {
        superAdminRole = createdRole;
      }
    }

    const centralUnit = await tx.orgUnit.create({
      data: {
        organizationId: org.id,
        code: 'UNIT-PUSAT',
        name: 'Unit Pusat',
        unitType: 'HEADQUARTERS',
      },
    });

    const superAdminUser = await tx.user.create({
      data: {
        organizationId: org.id,
        roleId: superAdminRole.id,
        unitId: centralUnit.id,
        email: payload.adminEmail,
        passwordHash,
        fullName: payload.adminFullName,
        isPlatformOwner: false,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        organizationId: true,
        roleId: true,
        unitId: true,
      },
    });

    return { organization: org, centralUnit, superAdmin: superAdminUser };
  });

  await recordAuditLog({
    organizationId: result.organization.id,
    actorId,
    action: 'ONBOARD_ORGANIZATION',
    entityName: 'organizations',
    entityId: result.organization.id,
    metadata: { code: result.organization.code, name: result.organization.name },
  });

  return result;
}

async function updateOrganization(actorId, id, data) {
  const org = await prisma.organization.update({
    where: { id },
    data,
  });

  await recordAuditLog({
    organizationId: org.id,
    actorId,
    action: 'UPDATE_ORGANIZATION',
    entityName: 'organizations',
    entityId: org.id,
    metadata: data,
  });

  return org;
}

async function listGlobalAuditLogs({ limit = 100, organizationId }) {
  const take = Math.min(Number(limit) || 100, 500);
  return prisma.auditLog.findMany({
    where: organizationId ? { organizationId } : undefined,
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      actor: { select: { id: true, fullName: true, email: true } },
      organization: { select: { id: true, code: true, name: true } },
    },
  });
}

module.exports = {
  listOrganizations,
  getOrganizationById,
  onboardOrganization,
  updateOrganization,
  listGlobalAuditLogs,
};
