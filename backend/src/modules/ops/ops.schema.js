const { z } = require('zod');

// Events (UC-08)
const createEventSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  picUserId: z.string().uuid(),
  title: z.string().min(2).max(191),
  location: z.string().max(255).nullable().optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime().nullable().optional(),
  description: z.string().nullable().optional(),
});

const updateEventSchema = createEventSchema.partial();

// Tasks (UC-06 & UC-07)
const createTaskSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  eventId: z.string().uuid().nullable().optional(),
  title: z.string().min(2).max(191),
  description: z.string().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED']).optional(),
});

const updateTaskSchema = createTaskSchema.partial();

const updateTaskStatusSchema = z.object({
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED']),
});

// Resources & Usages (UC-11)
const createResourceSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  name: z.string().min(2).max(191),
  category: z.string().min(2).max(100),
  stockQty: z.number().int().min(0).default(0),
  unitMeasure: z.string().min(1).max(50),
});

const updateResourceSchema = createResourceSchema.partial();

const recordUsageSchema = z.object({
  resourceId: z.string().uuid(),
  eventId: z.string().uuid().nullable().optional(),
  qtyUsed: z.number().int().positive('Jumlah pemakaian harus lebih dari 0'),
  notes: z.string().max(255).nullable().optional(),
});

module.exports = {
  createEventSchema,
  updateEventSchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  createResourceSchema,
  updateResourceSchema,
  recordUsageSchema,
};
