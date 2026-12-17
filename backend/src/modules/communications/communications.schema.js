const { z } = require('zod');

const createCommunicationSchema = z.object({
  targetUnitId: z.string().uuid().nullable().optional(),
  title: z.string().min(2).max(191),
  message: z.string().min(2),
});

module.exports = { createCommunicationSchema };
