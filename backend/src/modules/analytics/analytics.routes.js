const express = require('express');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const analyticsController = require('./analytics.controller');

const router = express.Router();

router.use(authenticate, requireTenant);

router.get('/dashboard', requirePermission('dashboard:read', 'analytics:read'), analyticsController.dashboard);
router.get('/export', requirePermission('analytics:export'), analyticsController.exportReports);

module.exports = router;
