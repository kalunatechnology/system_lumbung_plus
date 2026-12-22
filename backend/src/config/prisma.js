const { PrismaClient } = require('@prisma/client');
const { getTenantContext } = require('./tenantContext');

const TENANT_MODELS = new Set([
  'Role',
  'OrgUnit',
  'User',
  'UserRole',
  'UserUnitScope',
  'OrganizationSubscription',
  'DataRecord',
  'Event',
  'Task',
  'Resource',
  'ResourceUsage',
  'FieldReport',
  'Communication',
  'AuditLog',
  'Campaign',
  'CampaignRegion',
  'CampaignTarget',
  'CampaignActivity',
  'FieldExecution',
  'FieldEvidence',
  'IssueIncident',
  'Approval',
]);

const basePrisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

/**
 * Prisma Client Extension untuk isolasi multi-tenant otomatis (pengganti RLS di MySQL).
 * Saat platform staff melakukan impersonation, query tetap terkunci ke organizationId target.
 */
const prisma = basePrisma.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const ctx = getTenantContext();
        const isUnscopedPlatform =
          ctx?.platformRole &&
          ctx.platformRole !== 'NONE' &&
          !ctx.impersonationSessionId &&
          !ctx.impersonatorId;

        if (!TENANT_MODELS.has(model) || !ctx || isUnscopedPlatform || !ctx.organizationId) {
          return query(args);
        }

        const orgId = ctx.organizationId;

        if (
          operation === 'findMany' ||
          operation === 'findFirst' ||
          operation === 'findFirstOrThrow' ||
          operation === 'count' ||
          operation === 'aggregate' ||
          operation === 'groupBy' ||
          operation === 'updateMany' ||
          operation === 'deleteMany'
        ) {
          args.where = { ...(args.where || {}), organizationId: orgId };
          return query(args);
        }

        if (operation === 'create') {
          args.data = { ...(args.data || {}), organizationId: orgId };
          return query(args);
        }

        if (operation === 'createMany' && Array.isArray(args.data)) {
          args.data = args.data.map((row) => ({ ...row, organizationId: orgId }));
          return query(args);
        }

        const result = await query(args);

        if (
          (operation === 'findUnique' || operation === 'findUniqueOrThrow') &&
          result &&
          result.organizationId &&
          result.organizationId !== orgId
        ) {
          return null;
        }

        return result;
      },
    },
  },
});

module.exports = prisma;
