const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const { buildScopeFilter, assertUnitAccess } = require('../../utils/accessControl');

function serializeCampaign(c) {
  if (!c) return c;
  return {
    ...c,
    totalBudget: Number(c.totalBudget || 0),
    regions: Array.isArray(c.regions)
      ? c.regions.map((r) => ({ ...r, allocatedBudget: Number(r.allocatedBudget || 0) }))
      : undefined,
  };
}

// --- CAMPAIGNS ---
async function listCampaigns(organizationId, user) {
  const isOrgScope = user?.effectiveScopeLevel === 'ORG';
  const allowedUnits = Array.isArray(user?.allowedUnitIds) ? user.allowedUnitIds : [];

  const rows = await prisma.campaign.findMany({
    where: {
      organizationId,
      ...(!isOrgScope
        ? {
            OR: [
              { createdBy: user.id },
              ...(allowedUnits.length > 0
                ? [
                    { regions: { some: { unitId: { in: allowedUnits } } } },
                    { activities: { some: { unitId: { in: allowedUnits } } } },
                  ]
                : []),
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      creator: { select: { id: true, fullName: true } },
      regions: {
        where: !isOrgScope && allowedUnits.length > 0 ? { unitId: { in: allowedUnits } } : undefined,
        include: {
          unit: { select: { id: true, code: true, name: true } },
          coordinator: { select: { id: true, fullName: true } },
        },
      },
      targets: {
        where: !isOrgScope && allowedUnits.length > 0 ? { OR: [{ unitId: null }, { unitId: { in: allowedUnits } }] } : undefined,
      },
      _count: { select: { activities: true, issues: true, regions: true } },
    },
  });
  return rows.map(serializeCampaign);
}

async function createCampaign(organizationId, user, payload) {
  const created = await prisma.campaign.create({
    data: {
      organizationId,
      code: payload.code.toUpperCase(),
      name: payload.name,
      description: payload.description || null,
      status: payload.status || 'CREATION',
      startDate: new Date(payload.startDate),
      endDate: new Date(payload.endDate),
      totalBudget: BigInt(payload.totalBudget || 0),
      createdBy: user.id,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_CAMPAIGN',
    entityName: 'campaigns',
    entityId: created.id,
    metadata: { code: created.code, name: created.name },
  });
  return serializeCampaign(created);
}

async function updateCampaign(organizationId, user, id, payload) {
  if (user?.effectiveScopeLevel !== 'ORG') {
    throw new AppError('Akses ditolak: hanya level organisasi yang dapat mengubah kampanye induk', 403);
  }
  const existing = await prisma.campaign.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Kampanye tidak ditemukan', 404);

  const data = {};
  if (payload.name !== undefined) data.name = payload.name;
  if (payload.description !== undefined) data.description = payload.description;
  if (payload.status !== undefined) data.status = payload.status;
  if (payload.startDate !== undefined) data.startDate = new Date(payload.startDate);
  if (payload.endDate !== undefined) data.endDate = new Date(payload.endDate);
  if (payload.totalBudget !== undefined) data.totalBudget = BigInt(payload.totalBudget);

  const updated = await prisma.campaign.update({ where: { id }, data });
  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_CAMPAIGN',
    entityName: 'campaigns',
    entityId: updated.id,
    metadata: { status: updated.status },
  });
  return serializeCampaign(updated);
}

// --- REGIONS & TARGETS ---
async function addCampaignRegion(organizationId, user, campaignId, payload) {
  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, organizationId } });
  if (!campaign) throw new AppError('Kampanye tidak ditemukan', 404);

  if (payload.unitId) {
    assertUnitAccess(user, payload.unitId);
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  } else if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, null);
  }

  if (payload.coordinatorId) {
    const coord = await prisma.user.findFirst({ where: { id: payload.coordinatorId, organizationId } });
    if (!coord) throw new AppError('Koordinator tidak ditemukan di organisasi ini', 404);
  }

  const region = await prisma.campaignRegion.create({
    data: {
      organizationId,
      campaignId,
      unitId: payload.unitId || null,
      coordinatorId: payload.coordinatorId || null,
      geoCode: payload.geoCode,
      geoName: payload.geoName,
      allocatedBudget: BigInt(payload.allocatedBudget || 0),
      status: 'ASSIGNED',
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'ADD_CAMPAIGN_REGION',
    entityName: 'campaign_regions',
    entityId: region.id,
    metadata: { campaignId, geoCode: region.geoCode },
  });
  return { ...region, allocatedBudget: Number(region.allocatedBudget || 0) };
}

async function addCampaignTarget(organizationId, user, campaignId, payload) {
  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, organizationId } });
  if (!campaign) throw new AppError('Kampanye tidak ditemukan', 404);

  if (payload.campaignRegionId) {
    const reg = await prisma.campaignRegion.findFirst({
      where: { id: payload.campaignRegionId, campaignId, organizationId },
    });
    if (!reg) throw new AppError('Wilayah kampanye tidak ditemukan pada kampanye ini', 404);
    if (payload.unitId && reg.unitId && payload.unitId !== reg.unitId) {
      throw new AppError('Unit target tidak sesuai dengan unit wilayah kampanye yang dipilih', 400);
    }
  }

  if (payload.unitId) {
    assertUnitAccess(user, payload.unitId);
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  } else if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, null);
  }

  const target = await prisma.campaignTarget.create({
    data: {
      organizationId,
      campaignId,
      campaignRegionId: payload.campaignRegionId || null,
      unitId: payload.unitId || null,
      level: payload.level || 'CAMPAIGN',
      metricName: payload.metricName,
      targetValue: payload.targetValue,
      achievedValue: payload.achievedValue || 0,
      unitLabel: payload.unitLabel || 'orang',
    },
  });
  return target;
}

// --- ACTIVITIES & FIELD EXECUTIONS ---
async function listActivities(organizationId, user, { campaignId } = {}) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'picUserId', unitField: 'unitId' });
  const isOperator = user.effectiveScopeLevel === 'OWN';

  return prisma.campaignActivity.findMany({
    where: {
      organizationId,
      ...(campaignId ? { campaignId } : {}),
      ...(isOperator ? { status: { in: ['APPROVED', 'IN_PROGRESS', 'COMPLETED'] } } : scopeFilter),
    },
    orderBy: { scheduledAt: 'asc' },
    include: {
      campaign: { select: { id: true, code: true, name: true } },
      unit: { select: { id: true, code: true, name: true } },
      picUser: { select: { id: true, fullName: true } },
      executions: {
        orderBy: { checkInAt: 'desc' },
        take: 10,
        include: {
          operator: { select: { id: true, fullName: true } },
          evidences: true,
        },
      },
      _count: { select: { executions: true, issues: true } },
    },
  });
}

async function createActivity(organizationId, user, campaignId, payload) {
  const campaign = await prisma.campaign.findFirst({ where: { id: campaignId, organizationId } });
  if (!campaign) throw new AppError('Kampanye tidak ditemukan', 404);

  const targetUnitId = payload.unitId || user.unitId || null;
  if (user.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, targetUnitId);
  }
  if (targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit pelaksana tidak ditemukan di organisasi ini', 404);
  }
  if (payload.campaignRegionId) {
    const reg = await prisma.campaignRegion.findFirst({
      where: { id: payload.campaignRegionId, campaignId, organizationId },
    });
    if (!reg) throw new AppError('Wilayah kampanye tidak valid untuk kampanye ini', 404);
  }
  if (payload.picUserId) {
    const pic = await prisma.user.findFirst({ where: { id: payload.picUserId, organizationId } });
    if (!pic) throw new AppError('PIC user tidak ditemukan di organisasi ini', 404);
  }

  const act = await prisma.campaignActivity.create({
    data: {
      organizationId,
      campaignId,
      campaignRegionId: payload.campaignRegionId || null,
      unitId: targetUnitId,
      picUserId: payload.picUserId || user.id,
      title: payload.title,
      location: payload.location || null,
      scheduledAt: new Date(payload.scheduledAt),
      status: payload.status || 'DRAFT',
      notes: payload.notes || null,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_CAMPAIGN_ACTIVITY',
    entityName: 'campaign_activities',
    entityId: act.id,
    metadata: { title: act.title, status: act.status },
  });
  return act;
}

async function updateActivityStatus(organizationId, user, activityId, status) {
  const existing = await prisma.campaignActivity.findFirst({
    where: { id: activityId, organizationId },
  });
  if (!existing) throw new AppError('Aktivitas kampanye tidak ditemukan', 404);
  if (user.effectiveScopeLevel !== 'ORG' && existing.unitId) {
    assertUnitAccess(user, existing.unitId);
  }

  const updated = await prisma.campaignActivity.update({
    where: { id: activityId },
    data: { status },
  });
  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_ACTIVITY_STATUS',
    entityName: 'campaign_activities',
    entityId: updated.id,
    metadata: { from: existing.status, to: status },
  });
  return updated;
}

async function checkInActivity(organizationId, user, activityId, payload) {
  const act = await prisma.campaignActivity.findFirst({
    where: { id: activityId, organizationId },
  });
  if (!act) throw new AppError('Aktivitas tidak ditemukan', 404);
  if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, act.unitId);
  }
  if (act.status !== 'APPROVED' && act.status !== 'IN_PROGRESS') {
    throw new AppError('Check-in hanya diizinkan pada aktivitas berstatus APPROVED / IN_PROGRESS', 400);
  }

  const evidenceRows = Array.isArray(payload.evidences)
    ? payload.evidences.map((ev) => ({
        organizationId,
        fileKey: ev.fileKey,
        mimeType: ev.mimeType,
        caption: ev.caption || 'Foto Check-in Lapangan',
      }))
    : [];

  const exec = await prisma.fieldExecution.create({
    data: {
      organizationId,
      activityId,
      operatorId: user.id,
      status: 'CHECKED_IN',
      checkInLat: payload.checkInLat ?? null,
      checkInLng: payload.checkInLng ?? null,
      summary: payload.summary || null,
      ...(evidenceRows.length > 0 ? { evidences: { create: evidenceRows } } : {}),
    },
    include: { evidences: true },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CHECK_IN_EXECUTION',
    entityName: 'field_executions',
    entityId: exec.id,
    metadata: { activityId },
  });
  return exec;
}

async function checkOutExecution(organizationId, user, executionId, payload) {
  const exec = await prisma.fieldExecution.findFirst({
    where: { id: executionId, organizationId, operatorId: user.id },
  });
  if (!exec) throw new AppError('Sesi check-in tidak ditemukan', 404);

  const evidenceRows = Array.isArray(payload.evidences)
    ? payload.evidences.map((ev) => ({
        organizationId,
        fileKey: ev.fileKey,
        mimeType: ev.mimeType,
        caption: ev.caption || 'Foto Check-out Lapangan',
      }))
    : [];

  return prisma.fieldExecution.update({
    where: { id: executionId },
    data: {
      status: 'CHECKED_OUT',
      checkOutAt: new Date(),
      summary: payload.summary ?? exec.summary,
      ...(evidenceRows.length > 0 ? { evidences: { create: evidenceRows } } : {}),
    },
    include: { evidences: true },
  });
}

// --- ISSUE INCIDENTS ---
async function listIssues(organizationId, user) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'reportedBy', unitField: 'unitId' });
  return prisma.issueIncident.findMany({
    where: { organizationId, ...scopeFilter },
    orderBy: { createdAt: 'desc' },
    include: {
      campaign: { select: { id: true, code: true, name: true } },
      unit: { select: { id: true, name: true } },
      reporter: { select: { id: true, fullName: true } },
    },
  });
}

async function createIssue(organizationId, user, payload) {
  const targetUnitId = payload.unitId || user.unitId || null;
  if (user.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, targetUnitId);
  }
  if (payload.campaignId) {
    const camp = await prisma.campaign.findFirst({ where: { id: payload.campaignId, organizationId } });
    if (!camp) throw new AppError('Kampanye tidak ditemukan di organisasi ini', 404);
  }
  if (payload.activityId) {
    const act = await prisma.campaignActivity.findFirst({ where: { id: payload.activityId, organizationId } });
    if (!act) throw new AppError('Aktivitas tidak ditemukan di organisasi ini', 404);
  }

  const issue = await prisma.issueIncident.create({
    data: {
      organizationId,
      campaignId: payload.campaignId || null,
      activityId: payload.activityId || null,
      unitId: targetUnitId,
      reportedBy: user.id,
      title: payload.title,
      description: payload.description,
      severity: payload.severity || 'MEDIUM',
      status: 'OPEN',
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_ISSUE',
    entityName: 'issue_incidents',
    entityId: issue.id,
    metadata: { severity: issue.severity },
  });
  return issue;
}

async function updateIssue(organizationId, user, id, payload) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'reportedBy', unitField: 'unitId' });
  const existing = await prisma.issueIncident.findFirst({
    where: { id, organizationId, ...scopeFilter },
  });
  if (!existing) throw new AppError('Kendala lapangan tidak ditemukan atau di luar cakupan', 404);

  return prisma.issueIncident.update({
    where: { id },
    data: {
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.severity !== undefined ? { severity: payload.severity } : {}),
      ...(payload.resolutionNote !== undefined ? { resolutionNote: payload.resolutionNote } : {}),
    },
  });
}

// --- APPROVALS (Maker-Checker Anti-Self-Approval) ---
async function listApprovals(organizationId, user) {
  const where = {
    organizationId,
    ...(user?.effectiveScopeLevel !== 'ORG' ? { requesterId: user.id } : {}),
  };
  return prisma.approval.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      requester: { select: { id: true, fullName: true, email: true } },
      approver: { select: { id: true, fullName: true, email: true } },
    },
  });
}

async function createApproval(organizationId, user, payload) {
  const approval = await prisma.approval.create({
    data: {
      organizationId,
      entityType: payload.entityType,
      entityId: payload.entityId,
      requesterId: user.id,
      status: 'PENDING',
      notes: payload.notes || null,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'REQUEST_APPROVAL',
    entityName: 'approvals',
    entityId: approval.id,
    metadata: { entityType: approval.entityType, entityId: approval.entityId },
  });
  return approval;
}

async function decideApproval(organizationId, user, id, { decision, decisionNote }) {
  const existing = await prisma.approval.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Permintaan persetujuan tidak ditemukan', 404);
  if (existing.status !== 'PENDING') {
    throw new AppError('Permintaan persetujuan sudah diproses sebelumnya', 400);
  }
  if (existing.requesterId === user.id) {
    throw new AppError(
      'Segregation of Duties ditolak: pemohon (maker) tidak boleh menyetujui permintaannya sendiri',
      403
    );
  }

  const updated = await prisma.approval.update({
    where: { id },
    data: {
      status: decision,
      approverId: user.id,
      decisionNote: decisionNote || null,
      decidedAt: new Date(),
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: `APPROVAL_${decision}`,
    entityName: 'approvals',
    entityId: updated.id,
    metadata: { entityType: updated.entityType, requesterId: existing.requesterId },
  });
  return updated;
}

module.exports = {
  listCampaigns,
  createCampaign,
  updateCampaign,
  addCampaignRegion,
  addCampaignTarget,
  listActivities,
  createActivity,
  updateActivityStatus,
  checkInActivity,
  checkOutExecution,
  listIssues,
  createIssue,
  updateIssue,
  listApprovals,
  createApproval,
  decideApproval,
};
