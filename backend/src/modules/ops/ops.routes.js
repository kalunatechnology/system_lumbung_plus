const express = require('express');
const validate = require('../../middlewares/validate');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const opsController = require('./ops.controller');
const {
  createEventSchema,
  updateEventSchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  createResourceSchema,
  updateResourceSchema,
  recordUsageSchema,
} = require('./ops.schema');

const router = express.Router();

router.use(authenticate, requireTenant);

// Events (UC-08)
router.get('/events', requirePermission('events:read', 'events:manage', 'dashboard:read'), opsController.listEvents);
router.post('/events', requirePermission('events:manage'), validate(createEventSchema), opsController.createEvent);
router.patch('/events/:id', requirePermission('events:manage'), validate(updateEventSchema), opsController.updateEvent);

// Tasks (UC-06 & UC-07)
router.get('/tasks', requirePermission('tasks:read', 'tasks:read_own', 'tasks:manage'), opsController.listTasks);
router.post('/tasks', requirePermission('tasks:manage'), validate(createTaskSchema), opsController.createTask);
router.patch('/tasks/:id', requirePermission('tasks:manage'), validate(updateTaskSchema), opsController.updateTask);
router.patch(
  '/tasks/:id/status',
  requirePermission('tasks:manage', 'tasks:update_own'),
  validate(updateTaskStatusSchema),
  opsController.updateTaskStatus
);

// Resources & Usages (UC-11)
router.get('/resources', requirePermission('resources:read', 'resources:manage', 'dashboard:read'), opsController.listResources);
router.post('/resources', requirePermission('resources:manage'), validate(createResourceSchema), opsController.createResource);
router.patch('/resources/:id', requirePermission('resources:manage'), validate(updateResourceSchema), opsController.updateResource);
router.get('/resources/usages', requirePermission('resources:read', 'resources:manage', 'dashboard:read'), opsController.listUsages);
router.post('/resources/usages', requirePermission('resources:manage'), validate(recordUsageSchema), opsController.recordUsage);

module.exports = router;
