const { asyncHandler, sendSuccess } = require('../../utils/errors');
const opsService = require('./ops.service');

// Events
const listEvents = asyncHandler(async (req, res) => {
  const data = await opsService.listEvents(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Daftar agenda kegiatan');
});

const createEvent = asyncHandler(async (req, res) => {
  const data = await opsService.createEvent(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Agenda kegiatan berhasil dibuat', 201);
});

const updateEvent = asyncHandler(async (req, res) => {
  const data = await opsService.updateEvent(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Agenda kegiatan berhasil diperbarui');
});

// Tasks
const listTasks = asyncHandler(async (req, res) => {
  const data = await opsService.listTasks(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Daftar tugas');
});

const createTask = asyncHandler(async (req, res) => {
  const data = await opsService.createTask(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Tugas berhasil dibuat', 201);
});

const updateTask = asyncHandler(async (req, res) => {
  const data = await opsService.updateTask(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Tugas berhasil diperbarui');
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const data = await opsService.updateTaskStatus(req.user.organizationId, req.user, req.params.id, req.body.status);
  return sendSuccess(res, data, 'Status tugas berhasil diperbarui');
});

// Resources
const listResources = asyncHandler(async (req, res) => {
  const data = await opsService.listResources(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Daftar aset & logistik');
});

const createResource = asyncHandler(async (req, res) => {
  const data = await opsService.createResource(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Aset/logistik berhasil ditambahkan', 201);
});

const updateResource = asyncHandler(async (req, res) => {
  const data = await opsService.updateResource(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Aset/logistik berhasil diperbarui');
});

const recordUsage = asyncHandler(async (req, res) => {
  const data = await opsService.recordResourceUsage(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Pemakaian logistik berhasil dicatat', 201);
});

const listUsages = asyncHandler(async (req, res) => {
  const data = await opsService.listResourceUsages(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Riwayat pemakaian logistik');
});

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
  recordUsage,
  listUsages,
};
