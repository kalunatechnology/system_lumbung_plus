const { z } = require('zod');

const createDataRecordSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  category: z.string().min(2).max(100).trim(),
  payload: z.record(z.any()),
});

const updateDataRecordSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  category: z.string().min(2).max(100).trim().optional(),
  payload: z.record(z.any()).optional(),
});

module.exports = { createDataRecordSchema, updateDataRecordSchema };
