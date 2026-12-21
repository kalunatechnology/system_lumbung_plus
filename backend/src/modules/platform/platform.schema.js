const { z } = require('zod');

const createOrganizationSchema = z.object({
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(2).max(191).trim(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'TRIAL']).optional(),
  planId: z.string().uuid().optional(),
  planCode: z.string().min(2).max(64).optional(),
  adminEmail: z.string().email('Email Super Admin tidak valid'),
  adminFullName: z.string().min(2).max(191),
  adminPassword: z.string().min(6, 'Password minimal 6 karakter'),
});

const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(191).trim().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'TRIAL']).optional(),
});

const createPlanSchema = z.object({
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(2).max(191).trim(),
  maxUsers: z.number().int().positive(),
  maxUnits: z.number().int().positive(),
  maxStorageGb: z.number().int().positive(),
  monthlyPrice: z.number().int().min(0).default(0),
  features: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
});

const updatePlanSchema = createPlanSchema.partial();

const updateSubscriptionSchema = z.object({
  planId: z.string().uuid().optional(),
  status: z.enum(['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED']).optional(),
  customMaxUsers: z.number().int().positive().nullable().optional(),
  customMaxUnits: z.number().int().positive().nullable().optional(),
  customMaxStorage: z.number().int().positive().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

const startImpersonationSchema = z.object({
  targetUserId: z.string().uuid(),
  reason: z.string().min(5, 'Alasan impersonation minimal 5 karakter').max(255),
  durationMinutes: z.number().int().min(5).max(120).optional(),
});

module.exports = {
  createOrganizationSchema,
  updateOrganizationSchema,
  createPlanSchema,
  updatePlanSchema,
  updateSubscriptionSchema,
  startImpersonationSchema,
};
