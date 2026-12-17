const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission, requireRoles } = require('../../middlewares/auth');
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

// Roles (UC-02) - Super Admin
router.get('/roles', requireRoles('SUPER_ADMIN', 'ADMINISTRATOR'), adminController.listRoles);
router.post('/roles', requireRoles('SUPER_ADMIN'), validate(createRoleSchema), adminController.createRole);
router.patch('/roles/:id', requireRoles('SUPER_ADMIN'), validate(updateRoleSchema), adminController.updateRole);

// Audit Trail Organisasi (UC-03) - Super Admin
router.get('/audit', requireRoles('SUPER_ADMIN'), adminController.listAuditLogs);

// Org Units (UC-04)
router.get('/units', adminController.listUnits);
router.post('/units', requirePermission('units:manage'), validate(createUnitSchema), adminController.createUnit);
router.patch('/units/:id', requirePermission('units:manage'), validate(updateUnitSchema), adminController.updateUnit);

// Users (UC-04)
router.get('/users', requireRoles('SUPER_ADMIN', 'ADMINISTRATOR', 'KOORDINATOR', 'MANAJEMEN'), adminController.listUsers);
router.post('/users', requirePermission('users:manage'), validate(createUserSchema), adminController.createUser);
router.patch('/users/:id', requirePermission('users:manage'), validate(updateUserSchema), adminController.updateUser);

module.exports = router;
