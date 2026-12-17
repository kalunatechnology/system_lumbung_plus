const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

async function listRecords(organizationId, { category, unitId } = {}) {
  return prisma.dataRecord.findMany({
    where: {
      organizationId,
      ...(category ? { category } : {}),
      ...(unitId ? { unitId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });
}

async function createRecord(organizationId, actorId, payload) {
  if (payload.unitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  const record = await prisma.dataRecord.create({
    data: {
      organizationId,
      unitId: payload.unitId || null,
      createdBy: actorId,
      category: payload.category,
      payload: payload.payload,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'CREATE_DATA_RECORD',
    entityName: 'data_records',
    entityId: record.id,
    metadata: { category: record.category },
  });

  return record;
}

async function updateRecord(organizationId, actorId, id, payload) {
  const existing = await prisma.dataRecord.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Data record tidak ditemukan', 404);

  const record = await prisma.dataRecord.update({
    where: { id },
    data: payload,
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_DATA_RECORD',
    entityName: 'data_records',
    entityId: record.id,
  });

  return record;
}

async function deleteRecord(organizationId, actorId, id) {
  const existing = await prisma.dataRecord.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Data record tidak ditemukan', 404);

  await prisma.dataRecord.delete({ where: { id } });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'DELETE_DATA_RECORD',
    entityName: 'data_records',
    entityId: id,
  });
}

module.exports = { listRecords, createRecord, updateRecord, deleteRecord };
