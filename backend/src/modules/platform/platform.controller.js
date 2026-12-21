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

const listPlans = asyncHandler(async (req, res) => {
  const plans = await platformService.listPlans();
  return sendSuccess(res, plans, 'Daftar paket langganan');
});

const createPlan = asyncHandler(async (req, res) => {
  const plan = await platformService.createPlan(req.user.id, req.body);
  return sendSuccess(res, plan, 'Paket langganan berhasil dibuat', 201);
});

const updatePlan = asyncHandler(async (req, res) => {
  const plan = await platformService.updatePlan(req.user.id, req.params.id, req.body);
  return sendSuccess(res, plan, 'Paket langganan berhasil diperbarui');
});

const updateSubscription = asyncHandler(async (req, res) => {
  const sub = await platformService.updateOrganizationSubscription(req.user.id, req.params.id, req.body);
  return sendSuccess(res, sub, 'Langganan organisasi berhasil diperbarui');
});

const startImpersonation = asyncHandler(async (req, res) => {
  const data = await platformService.startImpersonation(req.user.id, req.body);
  return sendSuccess(res, data, 'Sesi impersonation dimulai', 201);
});

const endImpersonation = asyncHandler(async (req, res) => {
  const data = await platformService.endImpersonation(req.user.id, req.params.sessionId);
  return sendSuccess(res, data, 'Sesi impersonation diakhiri');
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
  listPlans,
  createPlan,
  updatePlan,
  updateSubscription,
  startImpersonation,
  endImpersonation,
  listAuditLogs,
};
