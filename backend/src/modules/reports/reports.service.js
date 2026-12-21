const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const { buildScopeFilter, assertUnitAccess } = require('../../utils/accessControl');

async function listReports(organizationId, user, { status, unitId, eventId } = {}) {
  if (unitId) assertUnitAccess(user, unitId);
  const scopeFilter = buildScopeFilter(user, { ownerField: 'userId', unitField: 'unitId' });

  return prisma.fieldReport.findMany({
    where: {
      organizationId,
      ...scopeFilter,
      ...(status ? { status } : {}),
      ...(unitId ? { unitId } : {}),
      ...(eventId ? { eventId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      author: { select: { id: true, fullName: true, email: true } },
      verifier: { select: { id: true, fullName: true, email: true } },
      event: { select: { id: true, title: true } },
    },
  });
}

async function createReport(organizationId, user, payload) {
  const targetUnitId = payload.unitId || user.unitId || null;
  if (targetUnitId) assertUnitAccess(user, targetUnitId);

  if (payload.eventId) {
    const event = await prisma.event.findFirst({ where: { id: payload.eventId, organizationId } });
    if (!event) throw new AppError('Event tidak ditemukan di organisasi ini', 404);
  }

  const report = await prisma.fieldReport.create({
    data: {
      organizationId,
      unitId: targetUnitId,
      userId: user.id,
      eventId: payload.eventId || null,
      summary: payload.summary,
      attachments: payload.attachments || [],
      status: 'SUBMITTED',
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'SUBMIT_FIELD_REPORT',
    entityName: 'field_reports',
    entityId: report.id,
  });

  return report;
}

async function resubmitReport(organizationId, user, id, payload) {
  const existing = await prisma.fieldReport.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Laporan lapangan tidak ditemukan', 404);

  const isWildcard = Array.isArray(user.permissions) && user.permissions.includes('*');
  if (existing.userId !== user.id && !isWildcard) {
    throw new AppError('Anda tidak berhak mengubah laporan ini', 403);
  }
  if (existing.status !== 'REVISION') {
    throw new AppError('Hanya laporan dengan status REVISION yang dapat diperbaiki dan dikirim ulang', 400);
  }

  const report = await prisma.fieldReport.update({
    where: { id },
    data: {
      ...(payload.summary ? { summary: payload.summary } : {}),
      ...(payload.attachments ? { attachments: payload.attachments } : {}),
      status: 'SUBMITTED',
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'RESUBMIT_FIELD_REPORT',
    entityName: 'field_reports',
    entityId: report.id,
  });

  return report;
}

async function verifyReport(organizationId, user, id, { decision, reviewNote }) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'userId', unitField: 'unitId' });
  const existing = await prisma.fieldReport.findFirst({
    where: { id, organizationId, ...scopeFilter },
  });
  if (!existing) {
    throw new AppError('Laporan lapangan tidak ditemukan atau berada di luar cakupan wilayah Anda', 404);
  }

  if (existing.status === 'VALIDATED') {
    throw new AppError('Laporan ini sudah berstatus VALIDATED', 400);
  }
  if (decision === 'REVISION' && (!reviewNote || reviewNote.trim().length < 3)) {
    throw new AppError('Catatan revisi (reviewNote) wajib diisi jika status REVISION', 400);
  }

  const report = await prisma.fieldReport.update({
    where: { id },
    data: {
      status: decision,
      reviewNote: reviewNote || null,
      verifiedBy: user.id,
      verifiedAt: new Date(),
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: `VERIFY_FIELD_REPORT_${decision}`,
    entityName: 'field_reports',
    entityId: report.id,
    metadata: { reviewNote: reviewNote || null },
  });

  return report;
}

module.exports = { listReports, createReport, resubmitReport, verifyReport };
