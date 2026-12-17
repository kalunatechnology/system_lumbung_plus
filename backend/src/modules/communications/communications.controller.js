const { asyncHandler, sendSuccess } = require('../../utils/errors');
const commService = require('./communications.service');

const list = asyncHandler(async (req, res) => {
  const data = await commService.listCommunications(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Daftar komunikasi internal');
});

const create = asyncHandler(async (req, res) => {
  const data = await commService.createCommunication(req.user.organizationId, req.user.id, req.body);
  return sendSuccess(res, data, 'Pesan koordinasi berhasil dikirim', 201);
});

module.exports = { list, create };
