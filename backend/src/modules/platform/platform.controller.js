const { asyncHandler, sendSuccess } = require('../../utils/errors');
const platformService = require('./platform.service');

const listOrganizations = asyncHandler(async (req, res) => {
  const orgs = await platformService.listOrganizations();
  return sendSuccess(res, orgs, 'Daftar organisasi');
});

const getOrganization = asyncHandler(async (req, res) => {
  const org = await platformService.getOrganizationById(req.params.id);
  return sendSuccess(res, org, 'Detail organisasi');
});

const onboardOrganization = asyncHandler(async (req, res) => {
  const created = await platformService.onboardOrganization(req.user.id, req.body);
  return sendSuccess(res, created, 'Onboarding organisasi berhasil', 201);
});

const updateOrganization = asyncHandler(async (req, res) => {
  const updated = await platformService.updateOrganization(req.user.id, req.params.id, req.body);
  return sendSuccess(res, updated, 'Organisasi berhasil diperbarui');
});

const listAuditLogs = asyncHandler(async (req, res) => {
  const logs = await platformService.listGlobalAuditLogs(req.query);
  return sendSuccess(res, logs, 'Audit trail platform');
});

module.exports = {
  listOrganizations,
  getOrganization,
  onboardOrganization,
  updateOrganization,
  listAuditLogs,
};
