const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const { assertUnitAccess } = require('../../utils/accessControl');

async function listCommunications(organizationId, user) {
  const where = { organizationId };

  if (user.effectiveScopeLevel !== 'ORG') {
    const allowed = Array.isArray(user.allowedUnitIds) ? user.allowedUnitIds : [];
    where.OR = [
      { targetUnitId: null },
      ...(allowed.length > 0 ? [{ targetUnitId: { in: allowed } }] : []),
    ];
  }

  return prisma.communication.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      sender: { select: { id: true, fullName: true, email: true } },
      targetUnit: { select: { id: true, code: true, name: true } },
    },
  });
}

async function createCommunication(organizationId, user, payload) {
  if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, payload.targetUnitId || null);
  }
  if (payload.targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit tujuan tidak ditemukan di organisasi ini', 404);
  }

  const comm = await prisma.communication.create({
    data: {
      organizationId,
      senderId: user.id,
      targetUnitId: payload.targetUnitId || null,
      title: payload.title,
      message: payload.message,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_COMMUNICATION',
    entityName: 'communications',
    entityId: comm.id,
    metadata: { title: comm.title, targetUnitId: comm.targetUnitId },
  });

  return comm;
}

module.exports = { listCommunications, createCommunication };
