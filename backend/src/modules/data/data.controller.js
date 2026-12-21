const { asyncHandler, sendSuccess } = require('../../utils/errors');
const dataService = require('./data.service');

const listRecords = asyncHandler(async (req, res) => {
  const data = await dataService.listRecords(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Daftar data terstruktur');
});

const createRecord = asyncHandler(async (req, res) => {
  const data = await dataService.createRecord(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Data berhasil disimpan', 201);
});

const updateRecord = asyncHandler(async (req, res) => {
  const data = await dataService.updateRecord(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Data berhasil diperbarui');
});

const deleteRecord = asyncHandler(async (req, res) => {
  await dataService.deleteRecord(req.user.organizationId, req.user, req.params.id);
  return sendSuccess(res, null, 'Data berhasil dihapus');
});

module.exports = { listRecords, createRecord, updateRecord, deleteRecord };
