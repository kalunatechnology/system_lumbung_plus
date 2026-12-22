const prisma = require('../../config/prisma');
const { buildScopeFilter } = require('../../utils/accessControl');

async function getDashboardSummary(organizationId, user) {
  const unitFilter =
    user.effectiveScopeLevel === 'UNIT_TREE' || user.effectiveScopeLevel === 'UNIT'
      ? { unitId: { in: user.allowedUnitIds || [] } }
      : {};

  const taskScope = buildScopeFilter(user, { ownerField: 'assigneeId', unitField: 'unitId' });
  const reportScope = buildScopeFilter(user, { ownerField: 'userId', unitField: 'unitId' });

  const [
    totalUsers,
    totalUnits,
    totalEvents,
    tasksByStatus,
    reportsByStatus,
    resourcesSummary,
  ] = await Promise.all([
    prisma.user.count({
      where: {
        organizationId,
        isActive: true,
        ...(user.effectiveScopeLevel === 'UNIT_TREE' || user.effectiveScopeLevel === 'UNIT'
          ? { userUnitScopes: { some: { unitId: { in: user.allowedUnitIds || [] } } } }
          : user.effectiveScopeLevel === 'OWN'
          ? { id: user.id }
          : {}),
      },
    }),
    prisma.orgUnit.count({
      where: {
        organizationId,
        ...(user.effectiveScopeLevel === 'UNIT_TREE' || user.effectiveScopeLevel === 'UNIT'
          ? { id: { in: user.allowedUnitIds || [] } }
          : {}),
      },
    }),
    prisma.event.count({ where: { organizationId, ...unitFilter } }),
    prisma.task.groupBy({
      by: ['status'],
      where: { organizationId, ...taskScope },
      _count: { _all: true },
    }),
    prisma.fieldReport.groupBy({
      by: ['status'],
      where: { organizationId, ...reportScope },
      _count: { _all: true },
    }),
    prisma.resource.aggregate({
      where: { organizationId, ...unitFilter },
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

async function exportReports(organizationId, user, { status, from, to } = {}) {
  const reportScope = buildScopeFilter(user, { ownerField: 'userId', unitField: 'unitId' });
  const where = {
    organizationId,
    ...reportScope,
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

  const rows = await prisma.fieldReport.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { code: true, name: true } },
      author: { select: { fullName: true, email: true } },
      verifier: { select: { fullName: true, email: true } },
      event: { select: { title: true, startAt: true } },
    },
  });

  if (user.allowPii) {
    return rows;
  }

  return rows.map((r) => ({
    ...r,
    author: r.author ? { fullName: r.author.fullName, email: '[TERMASKING]' } : null,
    verifier: r.verifier ? { fullName: r.verifier.fullName, email: '[TERMASKING]' } : null,
  }));
}

function toCsv(rows, allowPii = false) {
  const headers = ['id', 'status', 'unit', 'author', 'event', 'summary', 'verifier', 'verifiedAt', 'createdAt'];
  const escapeCell = (val) => {
    let str = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const lines = [headers.join(',')];
  for (const r of rows) {
    const authorLabel = allowPii ? r.author?.email || r.author?.fullName : r.author?.fullName;
    const verifierLabel = allowPii ? r.verifier?.email || r.verifier?.fullName : r.verifier?.fullName;
    lines.push(
      [
        r.id,
        r.status,
        r.unit?.name || '',
        authorLabel || '',
        r.event?.title || '',
        r.summary,
        verifierLabel || '',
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
