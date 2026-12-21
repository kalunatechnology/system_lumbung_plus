const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const env = require('../../config/env');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const reportsController = require('./reports.controller');
const { createReportSchema, reviseReportSchema, verifyReportSchema, presignUploadSchema } = require('./reports.schema');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(process.cwd(), env.uploadDir, req.user.organizationId, 'media');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const { AppError } = require('../../utils/errors');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Tipe file tidak diizinkan. Hanya JPG, PNG, WEBP, atau PDF.', 400));
    }
    return cb(null, true);
  },
});

const router = express.Router();

router.use(authenticate, requireTenant);

router.get('/', requirePermission('reports:read', 'reports:read_own', 'reports:verify'), reportsController.listReports);
router.post('/presign-upload', requirePermission('reports:create', 'reports:update_own'), validate(presignUploadSchema), reportsController.presignUpload);
router.get('/presign-download', requirePermission('reports:read', 'reports:read_own', 'reports:verify'), reportsController.presignDownload);
router.post('/upload', requirePermission('reports:create', 'reports:update_own'), upload.single('file'), reportsController.uploadAttachment);
router.post('/', requirePermission('reports:create'), validate(createReportSchema), reportsController.createReport);
router.patch('/:id/resubmit', requirePermission('reports:update_own'), validate(reviseReportSchema), reportsController.resubmitReport);
router.patch('/:id/verify', requirePermission('reports:verify'), validate(verifyReportSchema), reportsController.verifyReport);

module.exports = router;
