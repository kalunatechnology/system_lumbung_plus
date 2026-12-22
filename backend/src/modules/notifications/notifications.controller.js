const { asyncHandler, sendSuccess } = require('../../utils/errors');
const notificationsService = require('./notifications.service');

const listNotifications = asyncHandler(async (req, res) => {
  const data = await notificationsService.getActionableNotifications(
    req.user.organizationId,
    req.user
  );
  return sendSuccess(res, data, 'Daftar notifikasi & tindak lanjut lintas role');
});

module.exports = { listNotifications };
