const { z } = require('zod');

const createRoleSchema = z.object({
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(2).max(191).trim(),
  permissions: z.array(z.string().min(1)).default([]),
});

const updateRoleSchema = z.object({
  name: z.string().min(2).max(191).trim().optional(),
  permissions: z.array(z.string().min(1)).optional(),
});

const createUnitSchema = z.object({
  parentId: z.string().uuid().nullable().optional(),
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(2).max(191).trim(),
  unitType: z.string().min(2).max(64).trim(),
});

const updateUnitSchema = z.object({
  parentId: z.string().uuid().nullable().optional(),
  name: z.string().min(2).max(191).trim().optional(),
  unitType: z.string().min(2).max(64).trim().optional(),
});

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(191),
  roleId: z.string().uuid(),
  unitId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(191).optional(),
  roleId: z.string().uuid().optional(),
  unitId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

module.exports = {
  createRoleSchema,
  updateRoleSchema,
  createUnitSchema,
  updateUnitSchema,
  createUserSchema,
  updateUserSchema,
};
