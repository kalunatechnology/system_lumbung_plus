const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const dataController = require('./data.controller');
const { createDataRecordSchema, updateDataRecordSchema } = require('./data.schema');

const router = express.Router();

router.use(authenticate, requireTenant);

router.get('/', requirePermission('data:read', 'data:manage'), dataController.listRecords);
router.post('/', requirePermission('data:manage'), validate(createDataRecordSchema), dataController.createRecord);
router.patch('/:id', requirePermission('data:manage'), validate(updateDataRecordSchema), dataController.updateRecord);
router.delete('/:id', requirePermission('data:manage'), dataController.deleteRecord);

module.exports = router;
