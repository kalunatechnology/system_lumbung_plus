const prisma = require('../../config/prisma');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

// --- EVENTS (UC-08) ---
async function listEvents(organizationId, { unitId } = {}) {
  return prisma.event.findMany({
    where: {
      organizationId,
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

async function createEvent(organizationId, actorId, payload) {
  const pic = await prisma.user.findFirst({ where: { id: payload.picUserId, organizationId } });
  if (!pic) throw new AppError('PIC user tidak ditemukan di organisasi ini', 404);

  const event = await prisma.event.create({
    data: {
      organizationId,
      unitId: payload.unitId || null,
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
    actorId,
    action: 'CREATE_EVENT',
    entityName: 'events',
    entityId: event.id,
    metadata: { title: event.title },
  });
  return event;
}

async function updateEvent(organizationId, actorId, id, payload) {
  const existing = await prisma.event.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Agenda kegiatan tidak ditemukan', 404);

  const data = { ...payload };
  if (payload.startAt) data.startAt = new Date(payload.startAt);
  if (payload.endAt !== undefined) data.endAt = payload.endAt ? new Date(payload.endAt) : null;

  const event = await prisma.event.update({ where: { id }, data });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_EVENT',
    entityName: 'events',
    entityId: event.id,
  });
  return event;
}

// --- TASKS (UC-06 & UC-07) ---
async function listTasks(organizationId, user, { status, unitId, mine } = {}) {
  const where = {
    organizationId,
    ...(status ? { status } : {}),
    ...(unitId ? { unitId } : {}),
  };

  // Operator atau filter ?mine=true hanya melihat tugas miliknya
  if (user.roleCode === 'OPERATOR' || mine === 'true') {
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

async function createTask(organizationId, actorId, payload) {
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
      unitId: payload.unitId || null,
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
    actorId,
    action: 'CREATE_TASK',
    entityName: 'tasks',
    entityId: task.id,
    metadata: { title: task.title, assigneeId: task.assigneeId },
  });
  return task;
}

async function updateTask(organizationId, actorId, id, payload) {
  const existing = await prisma.task.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Tugas tidak ditemukan', 404);

  const data = { ...payload };
  if (payload.dueAt !== undefined) data.dueAt = payload.dueAt ? new Date(payload.dueAt) : null;

  const task = await prisma.task.update({ where: { id }, data });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_TASK',
    entityName: 'tasks',
    entityId: task.id,
    metadata: { status: task.status },
  });
  return task;
}

async function updateTaskStatus(organizationId, user, id, status) {
  const existing = await prisma.task.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Tugas tidak ditemukan', 404);

  if (user.roleCode === 'OPERATOR' && existing.assigneeId !== user.id) {
    throw new AppError('Operator hanya dapat memperbarui status tugas miliknya sendiri', 403);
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
async function listResources(organizationId, { category, unitId } = {}) {
  return prisma.resource.findMany({
    where: {
      organizationId,
      ...(category ? { category } : {}),
      ...(unitId ? { unitId } : {}),
    },
    orderBy: { name: 'asc' },
    include: {
      unit: { select: { id: true, code: true, name: true } },
    },
  });
}

async function createResource(organizationId, actorId, payload) {
  const resource = await prisma.resource.create({
    data: {
      organizationId,
      unitId: payload.unitId || null,
      name: payload.name,
      category: payload.category,
      stockQty: payload.stockQty ?? 0,
      unitMeasure: payload.unitMeasure,
    },
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'CREATE_RESOURCE',
    entityName: 'resources',
    entityId: resource.id,
    metadata: { name: resource.name, stockQty: resource.stockQty },
  });
  return resource;
}

async function updateResource(organizationId, actorId, id, payload) {
  const existing = await prisma.resource.findFirst({ where: { id, organizationId } });
  if (!existing) throw new AppError('Aset/logistik tidak ditemukan', 404);

  const resource = await prisma.resource.update({ where: { id }, data: payload });
  await recordAuditLog({
    organizationId,
    actorId,
    action: 'UPDATE_RESOURCE',
    entityName: 'resources',
    entityId: resource.id,
  });
  return resource;
}

async function recordResourceUsage(organizationId, actorId, payload) {
  const result = await prisma.$transaction(async (tx) => {
    const resource = await tx.resource.findFirst({
      where: { id: payload.resourceId, organizationId },
    });
    if (!resource) throw new AppError('Aset/logistik tidak ditemukan', 404);
    if (resource.stockQty < payload.qtyUsed) {
      throw new AppError(`Stok tidak mencukupi (tersedia: ${resource.stockQty} ${resource.unitMeasure})`, 400);
    }

    if (payload.eventId) {
      const event = await tx.event.findFirst({ where: { id: payload.eventId, organizationId } });
      if (!event) throw new AppError('Event tidak ditemukan di organisasi ini', 404);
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
        recordedBy: actorId,
        qtyUsed: payload.qtyUsed,
        notes: payload.notes || null,
      },
    });

    return { usage, resource: updatedResource };
  });

  await recordAuditLog({
    organizationId,
    actorId,
    action: 'RECORD_RESOURCE_USAGE',
    entityName: 'resource_usages',
    entityId: result.usage.id,
    metadata: { resourceId: payload.resourceId, qtyUsed: payload.qtyUsed },
  });

  return result;
}

async function listResourceUsages(organizationId, { resourceId, eventId } = {}) {
  return prisma.resourceUsage.findMany({
    where: {
      organizationId,
      ...(resourceId ? { resourceId } : {}),
      ...(eventId ? { eventId } : {}),
    },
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
