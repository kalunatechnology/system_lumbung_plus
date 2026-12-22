const { asyncHandler, sendSuccess } = require('../../utils/errors');
const campaignsService = require('./campaigns.service');

const listCampaigns = asyncHandler(async (req, res) => {
  const data = await campaignsService.listCampaigns(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Daftar kampanye');
});

const createCampaign = asyncHandler(async (req, res) => {
  const data = await campaignsService.createCampaign(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Kampanye berhasil dibuat', 201);
});

const updateCampaign = asyncHandler(async (req, res) => {
  const data = await campaignsService.updateCampaign(
    req.user.organizationId,
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, data, 'Kampanye berhasil diperbarui');
});

const addCampaignRegion = asyncHandler(async (req, res) => {
  const data = await campaignsService.addCampaignRegion(
    req.user.organizationId,
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, data, 'Wilayah kampanye berhasil ditambahkan', 201);
});

const addCampaignTarget = asyncHandler(async (req, res) => {
  const data = await campaignsService.addCampaignTarget(
    req.user.organizationId,
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, data, 'Target kampanye berhasil ditambahkan', 201);
});

const listActivities = asyncHandler(async (req, res) => {
  const data = await campaignsService.listActivities(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Daftar aktivitas kampanye');
});

const createActivity = asyncHandler(async (req, res) => {
  const data = await campaignsService.createActivity(
    req.user.organizationId,
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, data, 'Aktivitas kampanye berhasil dibuat', 201);
});

const updateActivityStatus = asyncHandler(async (req, res) => {
  const data = await campaignsService.updateActivityStatus(
    req.user.organizationId,
    req.user,
    req.params.activityId,
    req.body.status
  );
  return sendSuccess(res, data, 'Status aktivitas berhasil diperbarui');
});

const checkInActivity = asyncHandler(async (req, res) => {
  const data = await campaignsService.checkInActivity(
    req.user.organizationId,
    req.user,
    req.params.activityId,
    req.body
  );
  return sendSuccess(res, data, 'Check-in lapangan berhasil dicatat', 201);
});

const checkOutExecution = asyncHandler(async (req, res) => {
  const data = await campaignsService.checkOutExecution(
    req.user.organizationId,
    req.user,
    req.params.executionId,
    req.body
  );
  return sendSuccess(res, data, 'Check-out lapangan berhasil dicatat');
});

const listIssues = asyncHandler(async (req, res) => {
  const data = await campaignsService.listIssues(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Daftar kendala lapangan');
});

const createIssue = asyncHandler(async (req, res) => {
  const data = await campaignsService.createIssue(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Kendala lapangan berhasil dilaporkan', 201);
});

const updateIssue = asyncHandler(async (req, res) => {
  const data = await campaignsService.updateIssue(
    req.user.organizationId,
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, data, 'Status kendala berhasil diperbarui');
});

const listApprovals = asyncHandler(async (req, res) => {
  const data = await campaignsService.listApprovals(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Daftar persetujuan maker-checker');
});

const createApproval = asyncHandler(async (req, res) => {
  const data = await campaignsService.createApproval(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Permintaan persetujuan berhasil diajukan', 201);
});

const decideApproval = asyncHandler(async (req, res) => {
  const data = await campaignsService.decideApproval(
    req.user.organizationId,
    req.user,
    req.params.id,
    req.body
  );
  return sendSuccess(res, data, 'Keputusan persetujuan berhasil disimpan');
});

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
