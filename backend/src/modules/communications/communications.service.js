const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

async function listCommunications(organizationId, user) {
  const where = { organizationId };

  // Jika Operator, tampilkan pengumuman global org (targetUnitId null) atau khusus unitnya
  if (user.roleCode === 'OPERATOR' && user.unitId) {
    where.OR = [{ targetUnitId: null }, { targetUnitId: user.unitId }];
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

async function createCommunication(organizationId, senderId, payload) {
  if (payload.targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit tujuan tidak ditemukan di organisasi ini', 404);
  }

  const comm = await prisma.communication.create({
    data: {
      organizationId,
      senderId,
      targetUnitId: payload.targetUnitId || null,
      title: payload.title,
      message: payload.message,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: senderId,
    action: 'CREATE_COMMUNICATION',
    entityName: 'communications',
    entityId: comm.id,
    metadata: { title: comm.title, targetUnitId: comm.targetUnitId },
  });

  return comm;
}

module.exports = { listCommunications, createCommunication };
