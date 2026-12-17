const prisma = require('../../config/prisma');

async function getDashboardSummary(organizationId) {
  const [
    totalUsers,
    totalUnits,
    totalEvents,
    tasksByStatus,
    reportsByStatus,
    resourcesSummary,
  ] = await Promise.all([
    prisma.user.count({ where: { organizationId, isActive: true } }),
    prisma.orgUnit.count({ where: { organizationId } }),
    prisma.event.count({ where: { organizationId } }),
    prisma.task.groupBy({
      by: ['status'],
      where: { organizationId },
      _count: { _all: true },
    }),
    prisma.fieldReport.groupBy({
      by: ['status'],
      where: { organizationId },
      _count: { _all: true },
    }),
    prisma.resource.aggregate({
      where: { organizationId },
      _count: { _all: true },
      _sum: { stockQty: true },
    }),
  ]);

  return {
    totalUsers,
    totalUnits,
    totalEvents,
    tasks: tasksByStatus.reduce((acc, row) => ({ ...acc, [row.status]: row._count._all }), {}),
    fieldReports: reportsByStatus.reduce((acc, row) => ({ ...acc, [row.status]: row._count._all }), {}),
    resources: {
      totalItems: resourcesSummary._count._all,
      totalStockQty: resourcesSummary._sum.stockQty || 0,
    },
  };
}

async function exportReports(organizationId, { status, from, to } = {}) {
  const where = {
    organizationId,
    ...(status ? { status } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {}),
  };

  return prisma.fieldReport.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { code: true, name: true } },
      author: { select: { fullName: true, email: true } },
      verifier: { select: { fullName: true, email: true } },
      event: { select: { title: true, startAt: true } },
    },
  });
}

function toCsv(rows) {
  const headers = ['id', 'status', 'unit', 'author', 'event', 'summary', 'verifier', 'verifiedAt', 'createdAt'];
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.id,
        r.status,
        r.unit?.name || '',
        r.author?.fullName || '',
        r.event?.title || '',
        r.summary,
        r.verifier?.fullName || '',
        r.verifiedAt ? r.verifiedAt.toISOString() : '',
        r.createdAt.toISOString(),
      ]
        .map(escapeCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

module.exports = { getDashboardSummary, exportReports, toCsv };
