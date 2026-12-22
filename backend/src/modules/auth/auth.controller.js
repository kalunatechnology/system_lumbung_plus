const { asyncHandler, sendSuccess } = require('../../utils/errors');
const authService = require('./auth.service');

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, result, 'Login berhasil');
});

const me = asyncHandler(async (req, res) => {
  const activeRoleId = req.headers['x-active-role-id'] || req.user.activeRoleId || null;
  const profile = await authService.getProfile(req.user.id, activeRoleId, req.user.unitId);
  return sendSuccess(res, profile, 'Profil user');
});

const switchContext = asyncHandler(async (req, res) => {
  const result = await authService.switchContext(req.user.id, req.body);
  return sendSuccess(res, result, 'Konteks role/unit berhasil diganti');
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body);
  return sendSuccess(res, null, 'Password berhasil diperbarui');
});

const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshSession(req.user.id, {
    activeRoleId: req.headers['x-active-role-id'] || req.user.activeRoleId || null,
    activeUnitId: req.user.unitId || null,
    impersonationSessionId: req.user.impersonationSessionId || null,
  });
  return sendSuccess(res, result, 'Sesi berhasil diperpanjang');
});

module.exports = { login, me, switchContext, changePassword, refresh };
