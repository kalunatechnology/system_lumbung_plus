const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');
const { buildScopeFilter, assertUnitAccess } = require('../../utils/accessControl');

function hasTaskManage(user) {
  const perms = user?.permissions || [];
  return perms.includes('*') || perms.includes('tasks:manage');
}

// --- EVENTS (UC-08) ---
async function listEvents(organizationId, user, { unitId } = {}) {
  if (unitId) assertUnitAccess(user, unitId);
  const allowed = Array.isArray(user?.allowedUnitIds) ? user.allowedUnitIds : [];
  const scopeFilter =
    user?.effectiveScopeLevel === 'ORG'
      ? {}
      : user?.effectiveScopeLevel === 'OWN'
      ? {
          OR: [
            { picUserId: user.id },
            ...(allowed.length > 0 ? [{ unitId: { in: allowed } }] : []),
          ],
        }
      : buildScopeFilter(user, { ownerField: 'picUserId', unitField: 'unitId' });

  return prisma.event.findMany({
    where: {
      organizationId,
      ...scopeFilter,
      ...(unitId ? { unitId } : {}),
    },
    orderBy: { startAt: 'asc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
      picUser: { select: { id: true, fullName: true, email: true } },
      _count: { select: { tasks: true, fieldReports: true } },
    },
  });
}

async function createEvent(organizationId, user, payload) {
  const targetUnitId = payload.unitId || user.unitId || null;
  if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, targetUnitId);
  }
  if (targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  const pic = await prisma.user.findFirst({ where: { id: payload.picUserId, organizationId } });
  if (!pic) throw new AppError('PIC user tidak ditemukan di organisasi ini', 404);

  const event = await prisma.event.create({
    data: {
      organizationId,
      unitId: targetUnitId,
      picUserId: payload.picUserId,
      title: payload.title,
      location: payload.location || null,
      startAt: new Date(payload.startAt),
      endAt: payload.endAt ? new Date(payload.endAt) : null,
      description: payload.description || null,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_EVENT',
    entityName: 'events',
    entityId: event.id,
    metadata: { title: event.title },
  });
  return event;
}

async function updateEvent(organizationId, user, id, payload) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'picUserId', unitField: 'unitId' });
  const existing = await prisma.event.findFirst({ where: { id, organizationId, ...scopeFilter } });
  if (!existing) throw new AppError('Agenda kegiatan tidak ditemukan atau di luar cakupan akses', 404);

  if (payload.unitId) {
    assertUnitAccess(user, payload.unitId);
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }
  if (payload.picUserId) {
    const pic = await prisma.user.findFirst({ where: { id: payload.picUserId, organizationId } });
    if (!pic) throw new AppError('PIC user tidak ditemukan di organisasi ini', 404);
  }

  const data = { ...payload };
  if (payload.startAt) data.startAt = new Date(payload.startAt);
  if (payload.endAt !== undefined) data.endAt = payload.endAt ? new Date(payload.endAt) : null;

  const event = await prisma.event.update({ where: { id }, data });
  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_EVENT',
    entityName: 'events',
    entityId: event.id,
  });
  return event;
}

// --- TASKS (UC-06 & UC-07) ---
async function listTasks(organizationId, user, { status, unitId, mine } = {}) {
  if (unitId) assertUnitAccess(user, unitId);
  const scopeFilter = buildScopeFilter(user, { ownerField: 'assigneeId', unitField: 'unitId' });

  const where = {
    organizationId,
    ...scopeFilter,
    ...(status ? { status } : {}),
    ...(unitId ? { unitId } : {}),
  };

  if (mine === 'true') {
    where.assigneeId = user.id;
  }

  return prisma.task.findMany({
    where,
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
    include: {
      unit: { select: { id: true, code: true, name: true } },
      assignee: { select: { id: true, fullName: true, email: true } },
      event: { select: { id: true, title: true } },
    },
  });
}

async function createTask(organizationId, user, payload) {
  const targetUnitId = payload.unitId || user.unitId || null;
  if (user?.effectiveScopeLevel !== 'ORG') {
    assertUnitAccess(user, targetUnitId);
  }
  if (targetUnitId) {
    const unit = await prisma.orgUnit.findFirst({ where: { id: targetUnitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }

  if (payload.assigneeId) {
    const assignee = await prisma.user.findFirst({ where: { id: payload.assigneeId, organizationId } });
    if (!assignee) throw new AppError('Assignee tidak ditemukan di organisasi ini', 404);
  }
  if (payload.eventId) {
    const event = await prisma.event.findFirst({ where: { id: payload.eventId, organizationId } });
    if (!event) throw new AppError('Event tidak ditemukan di organisasi ini', 404);
  }

  const task = await prisma.task.create({
    data: {
      organizationId,
      unitId: targetUnitId,
      assigneeId: payload.assigneeId || null,
      eventId: payload.eventId || null,
      title: payload.title,
      description: payload.description || null,
      dueAt: payload.dueAt ? new Date(payload.dueAt) : null,
      status: payload.status || 'TODO',
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_TASK',
    entityName: 'tasks',
    entityId: task.id,
    metadata: { title: task.title, assigneeId: task.assigneeId },
  });
  return task;
}

async function updateTask(organizationId, user, id, payload) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'assigneeId', unitField: 'unitId' });
  const existing = await prisma.task.findFirst({ where: { id, organizationId, ...scopeFilter } });
  if (!existing) throw new AppError('Tugas tidak ditemukan atau di luar cakupan akses', 404);

  if (payload.unitId) {
    assertUnitAccess(user, payload.unitId);
    const unit = await prisma.orgUnit.findFirst({ where: { id: payload.unitId, organizationId } });
    if (!unit) throw new AppError('Unit tidak ditemukan di organisasi ini', 404);
  }
  if (payload.assigneeId) {
    const assignee = await prisma.user.findFirst({ where: { id: payload.assigneeId, organizationId } });
    if (!assignee) throw new AppError('Assignee tidak ditemukan di organisasi ini', 404);
  }
  if (payload.eventId) {
    const event = await prisma.event.findFirst({ where: { id: payload.eventId, organizationId } });
    if (!event) throw new AppError('Event tidak ditemukan di organisasi ini', 404);
  }

  const data = { ...payload };
  if (payload.dueAt !== undefined) data.dueAt = payload.dueAt ? new Date(payload.dueAt) : null;

  const task = await prisma.task.update({ where: { id }, data });
  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_TASK',
    entityName: 'tasks',
    entityId: task.id,
    metadata: { status: task.status },
  });
  return task;
}

async function updateTaskStatus(organizationId, user, id, status) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'assigneeId', unitField: 'unitId' });
  const existing = await prisma.task.findFirst({ where: { id, organizationId, ...scopeFilter } });
  if (!existing) throw new AppError('Tugas tidak ditemukan atau di luar cakupan akses', 404);

  if (!hasTaskManage(user) && existing.assigneeId !== user.id) {
    throw new AppError('Anda hanya dapat memperbarui status tugas milik sendiri', 403);
  }

  const task = await prisma.task.update({
    where: { id },
    data: { status },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_TASK_STATUS',
    entityName: 'tasks',
    entityId: task.id,
    metadata: { from: existing.status, to: status },
  });
  return task;
}

// --- RESOURCES & USAGES (UC-11) ---
async function listResources(organizationId, user, { category, unitId } = {}) {
  if (unitId) assertUnitAccess(user, unitId);
  const allowedUnits = Array.isArray(user?.allowedUnitIds) ? user.allowedUnitIds : [];
  const scopeFilter =
    user.effectiveScopeLevel === 'ORG'
      ? {}
      : { unitId: { in: allowedUnits } };

  const where = {
    organizationId,
    ...scopeFilter,
    ...(category ? { category } : {}),
    ...(unitId ? { unitId } : {}),
  };

  return prisma.resource.findMany({
    where,
    orderBy: { name: 'asc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
    },
  });
}

async function createResource(organizationId, user, payload) {
  const targetUnitId = payload.unitId || user.unitId || null;
  if (targetUnitId) assertUnitAccess(user, targetUnitId);

  const resource = await prisma.resource.create({
    data: {
      organizationId,
      unitId: targetUnitId,
      name: payload.name,
      category: payload.category,
      stockQty: payload.stockQty ?? 0,
      unitMeasure: payload.unitMeasure,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'CREATE_RESOURCE',
    entityName: 'resources',
    entityId: resource.id,
    metadata: { name: resource.name, stockQty: resource.stockQty },
  });
  return resource;
}

async function updateResource(organizationId, user, id, payload) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'id', unitField: 'unitId' });
  const existing = await prisma.resource.findFirst({
    where: { id, organizationId, ...(user.effectiveScopeLevel !== 'OWN' ? scopeFilter : {}) },
  });
  if (!existing) throw new AppError('Aset/logistik tidak ditemukan atau di luar cakupan akses', 404);

  if (payload.unitId) assertUnitAccess(user, payload.unitId);

  const resource = await prisma.resource.update({ where: { id }, data: payload });
  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'UPDATE_RESOURCE',
    entityName: 'resources',
    entityId: resource.id,
  });
  return resource;
}

async function recordResourceUsage(organizationId, user, payload) {
  const result = await prisma.$transaction(async (tx) => {
    const resource = await tx.resource.findFirst({
      where: { id: payload.resourceId, organizationId },
    });
    if (!resource) throw new AppError('Aset/logistik tidak ditemukan', 404);
    if (resource.unitId) assertUnitAccess(user, resource.unitId);

    if (resource.stockQty < payload.qtyUsed) {
      throw new AppError(`Stok tidak mencukupi (tersedia: ${resource.stockQty} ${resource.unitMeasure})`, 400);
    }

    if (payload.eventId) {
      const event = await tx.event.findFirst({
        where: { id: payload.eventId, organizationId },
        include: { unit: { select: { id: true, name: true, path: true } } },
      });
      if (!event) throw new AppError('Event tidak ditemukan di organisasi ini', 404);
      if (event.unitId) assertUnitAccess(user, event.unitId);

      // Pastikan aset unit tidak dipakai oleh kegiatan unit lain di luar cabangnya
      if (resource.unitId && event.unitId && resource.unitId !== event.unitId) {
        const resUnit = await tx.orgUnit.findFirst({
          where: { id: resource.unitId, organizationId },
          select: { id: true, name: true, path: true },
        });
        const isAncestorUnit =
          resUnit?.path && event.unit?.path && event.unit.path.startsWith(resUnit.path);
        if (!isAncestorUnit) {
          throw new AppError(
            `Aset milik unit "${resUnit?.name || resource.unitId}" tidak dapat didistribusikan ke kegiatan milik unit "${event.unit?.name || event.unitId}"`,
            400
          );
        }
      }
    }

    const updatedResource = await tx.resource.update({
      where: { id: resource.id },
      data: { stockQty: { decrement: payload.qtyUsed } },
    });

    const usage = await tx.resourceUsage.create({
      data: {
        organizationId,
        resourceId: resource.id,
        eventId: payload.eventId || null,
        recordedBy: user.id,
        qtyUsed: payload.qtyUsed,
        notes: payload.notes || null,
      },
    });

    return { usage, resource: updatedResource };
  });

  await recordAuditLog({
    organizationId,
    actorId: user.id,
    action: 'RECORD_RESOURCE_USAGE',
    entityName: 'resource_usages',
    entityId: result.usage.id,
    metadata: { resourceId: payload.resourceId, qtyUsed: payload.qtyUsed },
  });

  return result;
}

async function listResourceUsages(organizationId, user, { resourceId, eventId } = {}) {
  const scopeFilter = buildScopeFilter(user, { ownerField: 'recordedBy', unitField: 'unitId' });
  const where = {
    organizationId,
    ...(resourceId ? { resourceId } : {}),
    ...(eventId ? { eventId } : {}),
  };

  if (user.effectiveScopeLevel === 'UNIT_TREE' || user.effectiveScopeLevel === 'UNIT') {
    where.resource = { unitId: { in: user.allowedUnitIds || [] } };
  } else if (user.effectiveScopeLevel === 'OWN') {
    Object.assign(where, scopeFilter);
  }

  return prisma.resourceUsage.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      resource: { select: { id: true, name: true, unitMeasure: true } },
      event: { select: { id: true, title: true } },
      recorder: { select: { id: true, fullName: true } },
    },
  });
}

module.exports = {
  listEvents,
  createEvent,
  updateEvent,
  listTasks,
  createTask,
  updateTask,
  updateTaskStatus,
  listResources,
  createResource,
  updateResource,
  recordResourceUsage,
  listResourceUsages,
};
