const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const adminController = require('./admin.controller');
const {
  createRoleSchema,
  updateRoleSchema,
  createUnitSchema,
  updateUnitSchema,
  createUserSchema,
  updateUserSchema,
} = require('./admin.schema');

const router = express.Router();

router.use(authenticate, requireTenant);

// Roles
router.get('/roles', requirePermission('roles:read', 'roles:manage', 'users:manage'), adminController.listRoles);
router.post('/roles', requirePermission('roles:manage'), validate(createRoleSchema), adminController.createRole);
router.patch('/roles/:id', requirePermission('roles:manage'), validate(updateRoleSchema), adminController.updateRole);

// Audit Trail Organisasi
router.get('/audit', requirePermission('audit:read'), adminController.listAuditLogs);

// Org Units
router.get('/units', requirePermission('units:read', 'units:manage', 'dashboard:read'), adminController.listUnits);
router.post('/units', requirePermission('units:manage'), validate(createUnitSchema), adminController.createUnit);
router.patch('/units/:id', requirePermission('units:manage'), validate(updateUnitSchema), adminController.updateUnit);

// Users
router.get('/users', requirePermission('users:read', 'users:manage', 'tasks:manage'), adminController.listUsers);
router.post('/users', requirePermission('users:manage'), validate(createUserSchema), adminController.createUser);
router.patch('/users/:id', requirePermission('users:manage'), validate(updateUserSchema), adminController.updateUser);

module.exports = router;
