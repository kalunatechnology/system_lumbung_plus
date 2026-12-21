const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requirePlatformRoles } = require('../../middlewares/auth');
const platformController = require('./platform.controller');
const {
  createOrganizationSchema,
  updateOrganizationSchema,
  createPlanSchema,
  updatePlanSchema,
  updateSubscriptionSchema,
  startImpersonationSchema,
} = require('./platform.schema');

const router = express.Router();

router.use(authenticate);

// Organizations
router.get('/orgs', requirePlatformRoles('PLATFORM_OWNER', 'PLATFORM_SUPPORT', 'BILLING_ADMIN'), platformController.listOrganizations);
router.get('/orgs/:id', requirePlatformRoles('PLATFORM_OWNER', 'PLATFORM_SUPPORT', 'BILLING_ADMIN'), platformController.getOrganization);
router.post('/orgs', requirePlatformRoles('PLATFORM_OWNER', 'BILLING_ADMIN'), validate(createOrganizationSchema), platformController.onboardOrganization);
router.patch('/orgs/:id', requirePlatformRoles('PLATFORM_OWNER', 'BILLING_ADMIN'), validate(updateOrganizationSchema), platformController.updateOrganization);

// Subscription Plans & Org Subscriptions
router.get('/plans', requirePlatformRoles('PLATFORM_OWNER', 'BILLING_ADMIN'), platformController.listPlans);
router.post('/plans', requirePlatformRoles('PLATFORM_OWNER', 'BILLING_ADMIN'), validate(createPlanSchema), platformController.createPlan);
router.patch('/plans/:id', requirePlatformRoles('PLATFORM_OWNER', 'BILLING_ADMIN'), validate(updatePlanSchema), platformController.updatePlan);
router.patch('/orgs/:id/subscription', requirePlatformRoles('PLATFORM_OWNER', 'BILLING_ADMIN'), validate(updateSubscriptionSchema), platformController.updateSubscription);

// Impersonation
router.post('/impersonate', requirePlatformRoles('PLATFORM_OWNER', 'PLATFORM_SUPPORT'), validate(startImpersonationSchema), platformController.startImpersonation);
router.post('/impersonate/:sessionId/end', requirePlatformRoles('PLATFORM_OWNER', 'PLATFORM_SUPPORT'), platformController.endImpersonation);

// Audit
router.get('/audit', requirePlatformRoles('PLATFORM_OWNER', 'PLATFORM_SUPPORT', 'BILLING_ADMIN'), platformController.listAuditLogs);

module.exports = router;
