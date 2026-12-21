const prisma = require('../config/prisma');
const { getTenantContext } = require('../config/tenantContext');

/**
 * Mencatat aktivitas ke tabel audit_logs, otomatis menyertakan impersonatorId jika dalam sesi impersonation.
 */
async function recordAuditLog({
  organizationId = null,
  actorId,
  impersonatorId = undefined,
  action,
  entityName,
  entityId,
  metadata = null,
}) {
  if (!actorId) return null;
  const ctx = getTenantContext();
  const resolvedImpersonatorId =
    impersonatorId !== undefined ? impersonatorId : ctx?.impersonatorId || null;

  return prisma.auditLog.create({
    data: {
      organizationId,
      actorId,
      impersonatorId: resolvedImpersonatorId,
      action,
      entityName,
      entityId: String(entityId),
      metadata: metadata ?? undefined,
    },
  });
}

module.exports = { recordAuditLog };
