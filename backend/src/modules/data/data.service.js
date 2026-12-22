const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const {
  buildScopeFilter,
  assertUnitAccess,
  maskPiiRecord,
} = require('../../utils/accessControl');

function hasPerm(user, ...perms) {
  const list = user?.permissions || [];
  if (list.includes('*')) return true;
  return perms.some((p) => list.includes(p));
}

function assertCategoryPermission(user, category, mode = 'read') {
  if (category === 'BUDGET') {
    const ok =
      mode === 'read'
        ? hasPerm(user, 'budget:read', 'budget:manage', 'budget:create_line', 'expenses:create', 'expenses:approve')
        : hasPerm(user, 'budget:manage', 'budget:create_line', 'expenses:create', 'expenses:approve');
    if (!ok) throw new AppError('Akses ditolak: izin kategori BUDGET tidak mencukupi', 403);
    return;
  }
  if (category === 'RESIDENT') {
    const ok =
      mode === 'read'
        ? hasPerm(user, 'resident:read', 'resident:read_own', 'resident:manage', 'resident:create', 'resident:verify')
        : hasPerm(user, 'resident:manage', 'resident:create', 'resident:verify');
    if (!ok) throw new AppError('Akses ditolak: izin kategori RESIDENT tidak mencukupi', 403);
    return;
  }
  const ok =
    mode === 'read'
      ? hasPerm(user, 'data:read', 'data:manage')
      : hasPerm(user, 'data:manage');
  if (!ok) throw new AppError('Akses ditolak: izin kategori GENERAL tidak mencukupi', 403);
}

function getAllowedReadCategories(user) {
  const allowed = [];
  if (hasPerm(user, 'budget:read', 'budget:manage', 'budget:create_line', 'expenses:create', 'expenses:approve')) allowed.push('BUDGET');
  if (hasPerm(user, 'resident:read', 'resident:read_own', 'resident:manage', 'resident:create', 'resident:verify')) allowed.push('RESIDENT');
  if (hasPerm(user, 'data:read', 'data:manage')) allowed.push('GENERAL');
  return allowed;
}

async function listRecords(organizationId, user, { category, unitId } = {}) {
  let categoryFilter = {};
  if (category) {
    assertCategoryPermission(user, category, 'read');
    categoryFilter = { category };
  } else {
    const allowedCats = getAllowedReadCategories(user);
    if (allowedCats.length === 0) {
      throw new AppError('Anda tidak memiliki izin membaca data terstruktur', 403);
    }
    categoryFilter = { category: { in: allowedCats } };
  }

  if (unitId) {
    assertUnitAccess(user, unitId);
  }

  const scopeFilter = buildScopeFilter(user, { ownerField: 'createdBy', unitField: 'unitId' });

  const rows = await prisma.dataRecord.findMany({
    where: {
      organizationId,
      ...categoryFilter,
      ...scopeFilter,
      ...(unitId ? { unitId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      creator: { select: { id: true, fullName: true, email: true } },
    },
  });

  return rows.map((row) => maskPiiRecord(row, user.allowPii));
}

async function createRecord(organizationId, user, payload) {
  assertCategoryPermission(user, payload.category, 'write');

  const targetUnitId = payload.unitId || user.unitId || null;
  if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, targetUnitId);
  }
  if (targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  const containsPii =
    payload.category === 'RESIDENT' ? true : Boolean(payload.containsPii);

  const record = await prisma.dataRecord.create({
    data: {
      organizationId,
      unitId: targetUnitId,
      createdBy: user.id,
      category: payload.category,
      containsPii,
      payload: payload.payload,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_DATA_RECORD',
    entityName: 'data_records',
    entityId: record.id,
    metadata: { category: record.category, containsPii },
  });

  return maskPiiRecord(record, user.allowPii);
}

async function updateRecord(organizationId, user, id, payload) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'createdBy', unitField: 'unitId' });
  const existing = await prisma.dataRecord.findFirst({
    where: { id, organizationId, ...scopeFilter },
  });
  if (!existing) throw new AppError('Data record tidak ditemukan atau di luar cakupan akses', 404);

  assertCategoryPermission(user, existing.category, 'write');
  if (payload.category && payload.category !== existing.category) {
    assertCategoryPermission(user, payload.category, 'write');
  }
  if (payload.unitId) {
    assertUnitAccess(user, payload.unitId);
  }

  const nextCategory = payload.category || existing.category;
  const containsPii =
    nextCategory === 'RESIDENT'
      ? true
      : payload.containsPii !== undefined
      ? payload.containsPii
      : existing.containsPii;

  const record = await prisma.dataRecord.update({
    where: { id },
    data: { ...payload, containsPii },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_DATA_RECORD',
    entityName: 'data_records',
    entityId: record.id,
  });

  return maskPiiRecord(record, user.allowPii);
}

async function deleteRecord(organizationId, user, id) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'createdBy', unitField: 'unitId' });
  const existing = await prisma.dataRecord.findFirst({
    where: { id, organizationId, ...scopeFilter },
  });
  if (!existing) throw new AppError('Data record tidak ditemukan atau di luar cakupan akses', 404);

  assertCategoryPermission(user, existing.category, 'write');

  await prisma.dataRecord.delete({ where: { id } });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'DELETE_DATA_RECORD',
    entityName: 'data_records',
    entityId: id,
  });
}

module.exports = { listRecords, createRecord, updateRecord, deleteRecord };
