const prisma = require('../config/prisma');

/**
 * Mencatat aktivitas ke tabel audit_logs tanpa menggagalkan transaksi utama jika opsional.
 */
async function recordAuditLog({
  organizationId = null,
  actorId,
  action,
  entityName,
  entityId,
  metadata = null,
}) {
  if (!actorId) return null;
  return prisma.auditLog.create({
    data: {
      organizationId,
      actorId,
      action,
      entityName,
      entityId: String(entityId),
      metadata: metadata ?? undefined,
    },
  });
}

module.exports = { recordAuditLog };
