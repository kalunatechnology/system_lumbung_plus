const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

async function listReports(organizationId, user, { status, unitId, eventId } = {}) {
  const where = {
    organizationId,
    ...(status ? { status } : {}),
    ...(unitId ? { unitId } : {}),
    ...(eventId ? { eventId } : {}),
  };

  // Operator hanya melihat laporan yang dibuatnya sendiri
  if (user.roleCode === 'OPERATOR') {
    where.userId = user.id;
  }

  return prisma.fieldReport.findMany({
    where,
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
  if (payload.eventId) {
    const event = await prisma.event.findFirst({ where: { id: payload.eventId, organizationId } });
    if (!event) throw new AppError('Event tidak ditemukan di organisasi ini', 404);
  }

  const report = await prisma.fieldReport.create({
    data: {
      organizationId,
      unitId: payload.unitId || user.unitId || null,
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

/**
 * Sesuai BPMN: Operator memperbaiki laporan yang statusnya REVISION dan mengirim ulang -> SUBMITTED.
 */
async function resubmitReport(organizationId, user, id, payload) {
  const existing = await prisma.fieldReport.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Laporan lapangan tidak ditemukan', 404);

  if (existing.userId !== user.id && user.roleCode !== 'SUPER_ADMIN') {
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

/**
 * Sesuai BPMN: Koordinator memverifikasi laporan -> VALIDATED atau REVISION.
 */
async function verifyReport(organizationId, verifierId, id, { decision, reviewNote }) {
  const existing = await prisma.fieldReport.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Laporan lapangan tidak ditemukan', 404);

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
      verifiedBy: verifierId,
      verifiedAt: new Date(),
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: verifierId,
    action: `VERIFY_FIELD_REPORT_${decision}`,
    entityName: 'field_reports',
    entityId: report.id,
    metadata: { reviewNote: reviewNote || null },
  });

  return report;
}

module.exports = { listReports, createReport, resubmitReport, verifyReport };
