const { asyncHandler, sendSuccess } = require('../../utils/errors');
const adminService = require('./admin.service');

const listRoles = asyncHandler(async (req, res) => {
  const data = await adminService.listRoles(req.user.organizationId);
  return sendSuccess(res, data, 'Daftar role organisasi');
});

const createRole = asyncHandler(async (req, res) => {
  const data = await adminService.createRole(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Role berhasil dibuat', 201);
});

const updateRole = asyncHandler(async (req, res) => {
  const data = await adminService.updateRole(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Role berhasil diperbarui');
});

const listUnits = asyncHandler(async (req, res) => {
  const data = await adminService.listUnits(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Daftar unit organisasi');
});

const createUnit = asyncHandler(async (req, res) => {
  const data = await adminService.createUnit(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Unit berhasil dibuat', 201);
});

const updateUnit = asyncHandler(async (req, res) => {
  const data = await adminService.updateUnit(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Unit berhasil diperbarui');
});

const listUsers = asyncHandler(async (req, res) => {
  const data = await adminService.listUsers(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Daftar user organisasi');
});

const createUser = asyncHandler(async (req, res) => {
  const data = await adminService.createUser(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'User berhasil dibuat', 201);
});

const updateUser = asyncHandler(async (req, res) => {
  const data = await adminService.updateUser(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'User berhasil diperbarui');
});

const listAuditLogs = asyncHandler(async (req, res) => {
  const data = await adminService.listOrgAuditLogs(req.user.organizationId, req.query);
  return sendSuccess(res, data, 'Audit trail organisasi');
});

module.exports = {
  listRoles,
  createRole,
  updateRole,
  listUnits,
  createUnit,
  updateUnit,
  listUsers,
  createUser,
  updateUser,
  listAuditLogs,
};
