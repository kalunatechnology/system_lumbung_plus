const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant } = require('../../middlewares/auth');
const dataController = require('./data.controller');
const { createDataRecordSchema, updateDataRecordSchema } = require('./data.schema');

const router = express.Router();

router.use(authenticate, requireTenant);

// Pengecekan permission granular per kategori dilakukan dinamis di data.service.js
router.get('/', dataController.listRecords);
router.post('/', validate(createDataRecordSchema), dataController.createRecord);
router.patch('/:id', validate(updateDataRecordSchema), dataController.updateRecord);
router.delete('/:id', dataController.deleteRecord);

module.exports = router;
