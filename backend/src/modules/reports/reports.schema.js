const { z } = require('zod');

const attachmentItemSchema = z.object({
  url: z.string().min(1),
  filename: z.string().optional(),
  mimeType: z.string().optional(),
});

const createReportSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  eventId: z.string().uuid().nullable().optional(),
  summary: z.string().min(5, 'Ringkasan laporan minimal 5 karakter'),
  attachments: z.array(attachmentItemSchema).optional(),
});

const reviseReportSchema = z.object({
  summary: z.string().min(5, 'Ringkasan laporan minimal 5 karakter').optional(),
  attachments: z.array(attachmentItemSchema).optional(),
});

const verifyReportSchema = z.object({
  decision: z.enum(['VALIDATED', 'REVISION']),
  reviewNote: z.string().max(1000).optional(),
});

const presignUploadSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120).optional(),
});

module.exports = { createReportSchema, reviseReportSchema, verifyReportSchema, presignUploadSchema };
