const { z } = require('zod');

const createOrganizationSchema = z.object({
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(2).max(191).trim(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'TRIAL']).optional(),
  adminEmail: z.string().email('Email Super Admin tidak valid'),
  adminFullName: z.string().min(2).max(191),
  adminPassword: z.string().min(6, 'Password minimal 6 karakter'),
});

const updateOrganizationSchema = z.object({
  name: z.string().min(2).max(191).trim().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'TRIAL']).optional(),
});

module.exports = { createOrganizationSchema, updateOrganizationSchema };
