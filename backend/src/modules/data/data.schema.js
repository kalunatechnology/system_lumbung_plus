const { z } = require('zod');

const categoryEnum = z.enum(['BUDGET', 'RESIDENT', 'GENERAL']);

const createDataRecordSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  category: categoryEnum,
  containsPii: z.boolean().optional(),
  payload: z.record(z.any()),
});

const updateDataRecordSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  category: categoryEnum.optional(),
  containsPii: z.boolean().optional(),
  payload: z.record(z.any()).optional(),
});

module.exports = { createDataRecordSchema, updateDataRecordSchema };
