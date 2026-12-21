const prisma = require('../../config/prisma');
const { asyncHandler, sendSuccess, AppError } = require('../../utils/errors');
const env = require('../../config/env');
const reportsService = require('./reports.service');
const storageService = require('../../services/storage.service');
const { enforceOrgQuota } = require('../../utils/accessControl');

const listReports = asyncHandler(async (req, res) => {
  const data = await reportsService.listReports(req.user.organizationId, req.user, req.query);
  return sendSuccess(res, data, 'Daftar laporan lapangan');
});

const createReport = asyncHandler(async (req, res) => {
  const data = await reportsService.createReport(req.user.organizationId, req.user, req.body);
  return sendSuccess(res, data, 'Laporan lapangan berhasil dikirim', 201);
});

const resubmitReport = asyncHandler(async (req, res) => {
  const data = await reportsService.resubmitReport(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Laporan berhasil diperbaiki dan dikirim ulang');
});

const verifyReport = asyncHandler(async (req, res) => {
  const data = await reportsService.verifyReport(req.user.organizationId, req.user, req.params.id, req.body);
  return sendSuccess(res, data, 'Verifikasi laporan berhasil disimpan');
});

const uploadAttachment = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('File lampiran wajib diunggah', 400);
  }
  const fileSizeMb = Math.max(1, Math.ceil(req.file.size / (1024 * 1024)));
  await enforceOrgQuota(req.user.organizationId, 'maxStorageGb', fileSizeMb);

  await prisma.organizationSubscription.updateMany({
    where: { organizationId: req.user.organizationId },
    data: { usedStorageMb: { increment: fileSizeMb } },
  });

  const key = `${req.user.organizationId}/media/${req.file.filename}`;
  const relativePath = `/uploads/${key}`;
  return sendSuccess(
    res,
    {
      key,
      url: `${env.baseUrl}${relativePath}`,
      path: relativePath,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
    },
    'Lampiran berhasil diunggah',
    201
  );
});

const presignUpload = asyncHandler(async (req, res) => {
  await enforceOrgQuota(req.user.organizationId, 'maxStorageGb', 1);
  const data = await storageService.createPresignedUpload({
    organizationId: req.user.organizationId,
    filename: req.body.filename,
    mimeType: req.body.mimeType,
  });
  return sendSuccess(res, data, 'Presigned upload URL berhasil dibuat');
});

const presignDownload = asyncHandler(async (req, res) => {
  const data = await storageService.createPresignedDownload({
    organizationId: req.user.organizationId,
    key: req.query.key,
  });
  return sendSuccess(res, data, 'Signed download URL berhasil dibuat');
});

module.exports = {
  listReports,
  createReport,
  resubmitReport,
  verifyReport,
  uploadAttachment,
  presignUpload,
  presignDownload,
};
