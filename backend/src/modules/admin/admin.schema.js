const { z } = require('zod');

const createRoleSchema = z.object({
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(2).max(191).trim(),
  scopeLevel: z.enum(['ORG', 'UNIT_TREE', 'UNIT', 'OWN']).default('UNIT'),
  isExternal: z.boolean().default(false),
  allowPii: z.boolean().default(false),
  permissions: z.array(z.string().min(1)).default([]),
});

const updateRoleSchema = z.object({
  name: z.string().min(2).max(191).trim().optional(),
  scopeLevel: z.enum(['ORG', 'UNIT_TREE', 'UNIT', 'OWN']).optional(),
  isExternal: z.boolean().optional(),
  allowPii: z.boolean().optional(),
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

const userRoleAssignSchema = z.object({
  roleId: z.string().uuid(),
  scopeOverride: z.enum(['ORG', 'UNIT_TREE', 'UNIT', 'OWN']).nullable().optional(),
  isPrimary: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
});

const userUnitScopeAssignSchema = z.object({
  unitId: z.string().uuid(),
  roleId: z.string().uuid().nullable().optional(),
  includeChildren: z.boolean().optional(),
  isPrimary: z.boolean().optional(),
});

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2).max(191),
  isActive: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  roles: z.array(userRoleAssignSchema).optional(),
  unitScopes: z.array(userUnitScopeAssignSchema).optional(),
  // Backward-compatible single fields
  roleId: z.string().uuid().optional(),
  unitId: z.string().uuid().nullable().optional(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(191).optional(),
  isActive: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  password: z.string().min(6).optional(),
  roles: z.array(userRoleAssignSchema).optional(),
  unitScopes: z.array(userUnitScopeAssignSchema).optional(),
  // Backward-compatible single fields
  roleId: z.string().uuid().optional(),
  unitId: z.string().uuid().nullable().optional(),
});

module.exports = {
  createRoleSchema,
  updateRoleSchema,
  createUnitSchema,
  updateUnitSchema,
  createUserSchema,
  updateUserSchema,
};
