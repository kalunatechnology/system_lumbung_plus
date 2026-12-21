const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const commController = require('./communications.controller');
const { createCommunicationSchema } = require('./communications.schema');

const router = express.Router();

router.use(authenticate, requireTenant);

router.get('/', requirePermission('communications:read', 'communications:create'), commController.list);
router.post('/', requirePermission('communications:create'), validate(createCommunicationSchema), commController.create);

module.exports = router;
