const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const { signAuthToken } = require('../auth/auth.service');

const DEFAULT_TENANT_ROLES = [
  {
    code: 'SUPER_ADMIN',
    name: 'Super Admin',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['*'],
  },
  {
    code: 'ADMINISTRATOR',
    name: 'Administrator',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: [
      'units:read',
      'units:manage',
      'users:read',
      'users:manage',
      'roles:read',
      'data:read',
      'data:manage',
      'budget:read',
      'budget:manage',
      'resident:read',
      'resident:manage',
      'events:read',
      'events:manage',
      'resources:read',
      'resources:manage',
      'reports:read',
      'dashboard:read',
    ],
  },
  {
    code: 'ADMIN_WILAYAH',
    name: 'Admin Wilayah',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['units:read', 'units:manage', 'users:read', 'users:manage', 'roles:read', 'tasks:read', 'events:read', 'events:manage', 'resources:read', 'resources:manage', 'resident:read', 'dashboard:read'],
  },
  {
    code: 'BENDAHARA',
    name: 'Bendahara',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: ['budget:read', 'budget:manage', 'dashboard:read', 'analytics:read'],
  },
  {
    code: 'PIC_LOGISTIK',
    name: 'PIC Logistik',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: ['resources:read', 'resources:manage', 'events:read', 'dashboard:read'],
  },
  {
    code: 'DATA_VERIFIER',
    name: 'Verifikator Data',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['resident:read', 'resident:manage', 'resident:verify', 'dashboard:read'],
  },
  {
    code: 'MANAJEMEN',
    name: 'Manajemen',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: false,
    allowPii: false,
    permissions: ['dashboard:read', 'analytics:read', 'analytics:export', 'budget:read', 'reports:read', 'communications:read', 'communications:create'],
  },
  {
    code: 'KOORDINATOR_WILAYAH',
    name: 'Koordinator Wilayah',
    scopeLevel: 'UNIT_TREE',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['dashboard:read', 'units:read', 'users:read', 'resident:read', 'tasks:read', 'tasks:manage', 'events:read', 'events:manage', 'resources:read', 'resources:manage', 'reports:read', 'reports:verify', 'communications:read', 'communications:create'],
  },
  {
    code: 'OPERATOR',
    name: 'Operator',
    scopeLevel: 'OWN',
    isSystem: true,
    isExternal: false,
    allowPii: true,
    permissions: ['dashboard:read', 'resident:read', 'tasks:read_own', 'tasks:update_own', 'reports:create', 'reports:read_own', 'reports:update_own', 'communications:read'],
  },
  {
    code: 'AUDITOR',
    name: 'Auditor Eksternal',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: true,
    allowPii: false,
    permissions: ['dashboard:read', 'analytics:read', 'budget:read', 'reports:read', 'audit:read'],
  },
  {
    code: 'DONOR',
    name: 'Donor / Mitra',
    scopeLevel: 'ORG',
    isSystem: true,
    isExternal: true,
    allowPii: false,
    permissions: ['dashboard:read', 'analytics:read'],
  },
];

async function listOrganizations() {
  return prisma.organization.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      subscription: { include: { plan: true } },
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
      subscription: { include: { plan: true } },
      roles: true,
      orgUnits: { orderBy: { depth: 'asc' } },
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

  let selectedPlan = null;
  if (payload.planId) {
    selectedPlan = await prisma.subscriptionPlan.findUnique({ where: { id: payload.planId } });
  } else if (payload.planCode) {
    selectedPlan = await prisma.subscriptionPlan.findUnique({
      where: { code: payload.planCode.toUpperCase() },
    });
  } else {
    selectedPlan =
      (await prisma.subscriptionPlan.findUnique({ where: { code: 'STARTER' } })) ||
      (await prisma.subscriptionPlan.findFirst({ where: { isActive: true } }));
  }

  if (!selectedPlan) {
    throw new AppError('Paket langganan (SubscriptionPlan) tidak ditemukan', 400);
  }

  const result = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        code: payload.code.toUpperCase(),
        name: payload.name,
        status: payload.status || 'ACTIVE',
      },
    });

    const subscription = await tx.organizationSubscription.create({
      data: {
        organizationId: org.id,
        planId: selectedPlan.id,
        status: org.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
      },
    });

    let superAdminRole = null;
    for (const r of DEFAULT_TENANT_ROLES) {
      const createdRole = await tx.role.create({
        data: {
          organizationId: org.id,
          code: r.code,
          name: r.name,
          scopeLevel: r.scopeLevel,
          isSystem: r.isSystem,
          isExternal: r.isExternal,
          allowPii: r.allowPii,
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
        path: '/UNIT-PUSAT/',
        depth: 0,
      },
    });

    const superAdminUser = await tx.user.create({
      data: {
        organizationId: org.id,
        email: payload.adminEmail,
        passwordHash,
        fullName: payload.adminFullName,
        platformRole: 'NONE',
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        organizationId: true,
      },
    });

    await tx.userRole.create({
      data: {
        organizationId: org.id,
        userId: superAdminUser.id,
        roleId: superAdminRole.id,
        isPrimary: true,
      },
    });

    await tx.userUnitScope.create({
      data: {
        organizationId: org.id,
        userId: superAdminUser.id,
        unitId: centralUnit.id,
        roleId: superAdminRole.id,
        includeChildren: true,
        isPrimary: true,
      },
    });

    return { organization: org, subscription, centralUnit, superAdmin: superAdminUser };
  });

  await recordAuditLog({
    organizationId: result.organization.id,
    actorId,
    action: 'ONBOARD_ORGANIZATION',
    entityName: 'organizations',
    entityId: result.organization.id,
    metadata: { code: result.organization.code, plan: selectedPlan.code },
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

// --- SUBSCRIPTION PLANS & QUOTAS ---
async function listPlans() {
  return prisma.subscriptionPlan.findMany({
    orderBy: { monthlyPrice: 'asc' },
    include: { _count: { select: { subscriptions: true } } },
  });
}

async function createPlan(actorId, payload) {
  const plan = await prisma.subscriptionPlan.create({
    data: {
      ...payload,
      code: payload.code.toUpperCase(),
    },
  });
  await recordAuditLog({
    actorId,
    action: 'CREATE_SUBSCRIPTION_PLAN',
    entityName: 'subscription_plans',
    entityId: plan.id,
    metadata: { code: plan.code },
  });
  return plan;
}

async function updatePlan(actorId, id, payload) {
  const data = { ...payload };
  if (payload.code) data.code = payload.code.toUpperCase();
  const plan = await prisma.subscriptionPlan.update({ where: { id }, data });
  await recordAuditLog({
    actorId,
    action: 'UPDATE_SUBSCRIPTION_PLAN',
    entityName: 'subscription_plans',
    entityId: plan.id,
    metadata: payload,
  });
  return plan;
}

async function updateOrganizationSubscription(actorId, organizationId, payload) {
  const existing = await prisma.organizationSubscription.findUnique({ where: { organizationId } });
  if (!existing) throw new AppError('Subscription organisasi tidak ditemukan', 404);

  const data = { ...payload };
  if (payload.endsAt !== undefined) {
    data.endsAt = payload.endsAt ? new Date(payload.endsAt) : null;
  }

  const sub = await prisma.organizationSubscription.update({
    where: { organizationId },
    data,
    include: { plan: true },
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_ORG_SUBSCRIPTION',
    entityName: 'organization_subscriptions',
    entityId: sub.id,
    metadata: payload,
  });
  return sub;
}

// --- IMPERSONATION ---
async function startImpersonation(platformUserId, { targetUserId, reason, durationMinutes = 30 }) {
  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: {
      organization: true,
      userRoles: { include: { role: true } },
      userUnitScopes: { include: { unit: true, role: true } },
    },
  });

  if (!targetUser || !targetUser.isActive) {
    throw new AppError('User target tidak ditemukan atau tidak aktif', 404);
  }
  if (targetUser.platformRole !== 'NONE' || !targetUser.organizationId) {
    throw new AppError('Tidak dapat melakukan impersonation terhadap akun Platform', 403);
  }

  const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
  const session = await prisma.impersonationSession.create({
    data: {
      platformUserId,
      targetUserId: targetUser.id,
      targetOrgId: targetUser.organizationId,
      reason,
      expiresAt,
    },
  });

  const token = signAuthToken(targetUser, { impersonationSessionId: session.id });

  await recordAuditLog({
    organizationId: targetUser.organizationId,
    actorId: platformUserId,
    impersonatorId: platformUserId,
    action: 'START_IMPERSONATION',
    entityName: 'impersonation_sessions',
    entityId: session.id,
    metadata: { targetUserId: targetUser.id, reason, expiresAt },
  });

  return { session, token };
}

async function endImpersonation(platformUserId, sessionId) {
  const session = await prisma.impersonationSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new AppError('Sesi impersonation tidak ditemukan', 404);

  const updated = await prisma.impersonationSession.update({
    where: { id: sessionId },
    data: { endedAt: new Date() },
  });

  await recordAuditLog({
    organizationId: session.targetOrgId,
    actorId: platformUserId,
    impersonatorId: platformUserId,
    action: 'END_IMPERSONATION',
    entityName: 'impersonation_sessions',
    entityId: session.id,
  });

  return updated;
}

async function listGlobalAuditLogs({ limit = 100, organizationId }) {
  const take = Math.min(Number(limit) || 100, 500);
  return prisma.auditLog.findMany({
    where: organizationId ? { organizationId } : undefined,
    orderBy: { createdAt: 'desc' },
    take,
    include: {
      actor: { select: { id: true, fullName: true, email: true, platformRole: true } },
      impersonator: { select: { id: true, fullName: true, email: true, platformRole: true } },
      organization: { select: { id: true, code: true, name: true } },
    },
  });
}

module.exports = {
  listOrganizations,
  getOrganizationById,
  onboardOrganization,
  updateOrganization,
  listPlans,
  createPlan,
  updatePlan,
  updateOrganizationSubscription,
  startImpersonation,
  endImpersonation,
  listGlobalAuditLogs,
};
