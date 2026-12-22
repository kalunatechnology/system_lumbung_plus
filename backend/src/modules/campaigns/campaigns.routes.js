const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const controller = require('./campaigns.controller');
const {
  createCampaignSchema,
  updateCampaignSchema,
  createRegionSchema,
  createTargetSchema,
  createActivitySchema,
  updateActivityStatusSchema,
  checkInSchema,
  checkOutSchema,
  createIssueSchema,
  updateIssueSchema,
  createApprovalSchema,
  decideApprovalSchema,
} = require('./campaigns.schema');

const router = express.Router();

router.use(authenticate, requireTenant);

// Approvals (Maker-Checker)
router.get('/approvals', requirePermission('approvals:read', 'approvals:decide', 'campaigns:approve_plan', 'expenses:approve'), controller.listApprovals);
router.post('/approvals', requirePermission('approvals:create', 'campaigns:manage', 'expenses:create'), validate(createApprovalSchema), controller.createApproval);
router.patch('/approvals/:id/decide', requirePermission('approvals:decide', 'campaigns:approve_plan', 'expenses:approve'), validate(decideApprovalSchema), controller.decideApproval);

// Issues / Kendala Lapangan
router.get('/issues', requirePermission('issues:read', 'issues:manage', 'issues:create', 'dashboard:read'), controller.listIssues);
router.post('/issues', requirePermission('issues:create', 'issues:manage'), validate(createIssueSchema), controller.createIssue);
router.patch('/issues/:id', requirePermission('issues:manage', 'issues:update'), validate(updateIssueSchema), controller.updateIssue);

// Activities & Executions
router.get('/activities', requirePermission('activities:read', 'activities:read_assigned', 'activities:manage', 'campaigns:read'), controller.listActivities);
router.patch('/activities/:activityId/status', requirePermission('activities:manage', 'campaigns:approve_plan'), validate(updateActivityStatusSchema), controller.updateActivityStatus);
router.post('/activities/:activityId/check-in', requirePermission('executions:create_own', 'activities:manage'), validate(checkInSchema), controller.checkInActivity);
router.patch('/executions/:executionId/check-out', requirePermission('executions:create_own', 'activities:manage'), validate(checkOutSchema), controller.checkOutExecution);

// Campaigns, Regions & Targets
router.get('/', requirePermission('campaigns:read', 'campaigns:manage', 'dashboard:read'), controller.listCampaigns);
router.post('/', requirePermission('campaigns:manage'), validate(createCampaignSchema), controller.createCampaign);
router.patch('/:id', requirePermission('campaigns:manage', 'campaigns:approve_plan', 'campaigns:close'), validate(updateCampaignSchema), controller.updateCampaign);
router.post('/:id/regions', requirePermission('campaign_regions:manage', 'campaigns:manage'), validate(createRegionSchema), controller.addCampaignRegion);
router.post('/:id/targets', requirePermission('targets:manage', 'campaigns:manage'), validate(createTargetSchema), controller.addCampaignTarget);
router.post('/:id/activities', requirePermission('activities:manage', 'campaigns:manage'), validate(createActivitySchema), controller.createActivity);

module.exports = router;
