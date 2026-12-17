const { PrismaClient } = require('@prisma/client');
const { getTenantContext } = require('./tenantContext');

const TENANT_MODELS = new Set([
  'Role',
  'OrgUnit',
  'User',
  'DataRecord',
  'Event',
  'Task',
  'Resource',
  'ResourceUsage',
  'FieldReport',
  'Communication',
  'AuditLog',
]);

const basePrisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

/**
 * Prisma Client Extension untuk isolasi multi-tenant otomatis (pengganti RLS di MySQL).
 * Setiap query pada model tenant otomatis terkunci ke organizationId dari request context.
 */
const prisma = basePrisma.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        const ctx = getTenantContext();

        if (!TENANT_MODELS.has(model) || !ctx || ctx.isPlatformOwner || !ctx.organizationId) {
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

        // Post-check untuk operasi berbasis unique key (findUnique, update, delete)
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
