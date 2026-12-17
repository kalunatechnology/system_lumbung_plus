const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requirePlatformOwner } = require('../../middlewares/auth');
const platformController = require('./platform.controller');
const { createOrganizationSchema, updateOrganizationSchema } = require('./platform.schema');

const router = express.Router();

router.use(authenticate, requirePlatformOwner);

router.get('/orgs', platformController.listOrganizations);
router.post('/orgs', validate(createOrganizationSchema), platformController.onboardOrganization);
router.get('/orgs/:id', platformController.getOrganization);
router.patch('/orgs/:id', validate(updateOrganizationSchema), platformController.updateOrganization);
router.get('/audit', platformController.listAuditLogs);

module.exports = router;
