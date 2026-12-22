const express = require('express');
const { authenticate, requireTenant } = require('../../middlewares/auth');
const notificationsController = require('./notifications.controller');

const router = express.Router();

router.use(authenticate, requireTenant);

router.get('/', notificationsController.listNotifications);

module.exports = router;
