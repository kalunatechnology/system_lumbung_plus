const prisma = require('../config/prisma');
const { AppError } = require('./errors');

/**
 * Membangun filter Prisma `where` sesuai effectiveScopeLevel user (ORG | UNIT_TREE | UNIT | OWN).
 */
function buildScopeFilter(user, { ownerField = 'userId', unitField = 'unitId' } = {}) {
  const scope = user?.effectiveScopeLevel || 'OWN';

  if (scope === 'ORG') {
    return {};
  }

  if (scope === 'UNIT_TREE' || scope === 'UNIT') {
    const allowed = Array.isArray(user?.allowedUnitIds) ? user.allowedUnitIds : [];
    if (allowed.length === 0) {
      return { [ownerField]: user.id };
    }
    return { [unitField]: { in: allowed } };
  }

  return { [ownerField]: user.id };
}

/**
 * Memastikan user berhak mengakses/menulis ke targetUnitId sesuai unit-tree scope.
 */
function assertUnitAccess(user, targetUnitId) {
  const scope = user?.effectiveScopeLevel || 'OWN';
  if (scope === 'ORG') return;

  if (!targetUnitId) {
    throw new AppError('Akses ditolak: role dengan cakupan terbatas wajib menyertakan unitId', 403);
  }

  const allowed = Array.isArray(user?.allowedUnitIds) ? user.allowedUnitIds : [];
  if (!allowed.includes(targetUnitId)) {
    throw new AppError('Akses unit ditolak: unit berada di luar cakupan wilayah Anda', 403);
  }
}

function maskString(val, visibleTail = 4) {
  const str = String(val || '');
  if (str.length <= visibleTail) return '****';
  return `${'*'.repeat(Math.min(10, str.length - visibleTail))}${str.slice(-visibleTail)}`;
}

/**
 * Masking field PII pada DataRecord jika role tidak memiliki allowPii.
 */
function maskPiiRecord(record, allowPii) {
  if (!record || allowPii || !record.containsPii) {
    return record;
  }

  const payload =
    record.payload && typeof record.payload === 'object' ? { ...record.payload } : {};

  if (payload.nik) payload.nik = maskString(payload.nik, 4);
  if (payload.phone) payload.phone = maskString(payload.phone, 3);
  if (payload.noHp) payload.noHp = maskString(payload.noHp, 3);
  if (payload.address) payload.address = '[TERMASKING - PII]';
  if (payload.domicile) {
    const parts = String(payload.domicile).split(',');
    payload.domicile = parts.length > 1 ? `***, ${parts.slice(1).join(',').trim()}` : '[TERMASKING]';
  }

  return { ...record, payload };
}

/**
 * Memeriksa kuota SaaS organisasi (maxUsers, maxUnits, maxStorageGb).
 */
async function enforceOrgQuota(organizationId, metric, increment = 1) {
  const sub = await prisma.organizationSubscription.findUnique({
    where: { organizationId },
    include: { plan: true },
  });

  if (!sub || !sub.plan) {
    return; // Jika belum ada subscription row, izinkan default
  }

  if (sub.status === 'CANCELLED' || sub.status === 'EXPIRED') {
    throw new AppError(`Langganan organisasi berstatus ${sub.status}. Silakan perbarui paket.`, 403);
  }

  if (metric === 'maxUsers') {
    const limit = sub.customMaxUsers ?? sub.plan.maxUsers;
    const current = await prisma.user.count({ where: { organizationId } });
    if (current + increment > limit) {
      throw new AppError(`Kuota user organisasi terlampaui (maksimal ${limit} user pada paket ${sub.plan.name})`, 403);
    }
  } else if (metric === 'maxUnits') {
    const limit = sub.customMaxUnits ?? sub.plan.maxUnits;
    const current = await prisma.orgUnit.count({ where: { organizationId } });
    if (current + increment > limit) {
      throw new AppError(`Kuota unit organisasi terlampaui (maksimal ${limit} unit pada paket ${sub.plan.name})`, 403);
    }
  } else if (metric === 'maxStorageGb') {
    const limitGb = sub.customMaxStorage ?? sub.plan.maxStorageGb;
    const limitMb = limitGb * 1024;
    if (sub.usedStorageMb + increment > limitMb) {
      throw new AppError(`Kuota penyimpanan organisasi terlampaui (maksimal ${limitGb} GB pada paket ${sub.plan.name})`, 403);
    }
  }
}

module.exports = {
  buildScopeFilter,
  assertUnitAccess,
  maskPiiRecord,
  enforceOrgQuota,
};
