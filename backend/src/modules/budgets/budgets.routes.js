const express = require('express');
const { z } = require('zod');
const { authenticate, requireTenant, requirePermission } = require('../../middlewares/auth');
const validate = require('../../middlewares/validate');
const ctrl = require('./budgets.controller');

const router = express.Router();
router.use(authenticate, requireTenant);

const READ_PERMS = ['budget:read', 'budget:manage', 'budget:create_line', 'expenses:create', 'expenses:approve'];
const MAKER_PERMS = ['budget:manage', 'budget:create_line', 'expenses:create'];
const APPROVER_PERMS = ['expenses:approve', 'budget:approve_addendum', 'budget:approve_reallocation', 'approvals:decide'];

const createBudgetSchema = z.object({
  code: z.string().max(40).optional(),
  name: z.string().min(2).max(150),
  description: z.string().max(500).optional(),
  budgetType: z.enum(['OPERATING', 'CAPITAL', 'CAMPAIGN']).optional(),
  controlPolicy: z.enum(['HARD_STOP', 'APPROVAL_ESCALATION', 'SOFT_WARNING']).optional(),
  fiscalYear: z.string().min(4).max(10).optional(),
  planned: z.number().positive(),
  unitId: z.string().uuid().nullable().optional(),
});

const decideSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().max(500).optional(),
});

const closeSchema = z.object({
  note: z.string().max(500).optional(),
});

const reservationSchema = z.object({
  amount: z.number().positive(),
  description: z.string().min(2).max(300),
  reference: z.string().max(120).optional(),
});

const settleSchema = z.object({
  action: z.enum(['RECOGNIZE', 'RELEASE']),
  amount: z.number().positive().optional(),
  note: z.string().max(400).optional(),
});

const reverseSchema = z.object({
  amount: z.number().positive(),
  note: z.string().min(3).max(400),
});

const revisionSchema = z.object({
  revisionType: z.enum(['INCREASE', 'DECREASE']),
  amount: z.number().positive(),
  reason: z.string().min(3).max(400),
});

const transferSchema = z.object({
  fromBudgetId: z.string().uuid(),
  toBudgetId: z.string().uuid(),
  amount: z.number().positive(),
  reason: z.string().min(3).max(400),
});

router.get('/', requirePermission(...READ_PERMS), ctrl.listBudgets);
router.post('/', requirePermission(...MAKER_PERMS), validate(createBudgetSchema), ctrl.createBudget);
router.post('/:id/submit', requirePermission(...MAKER_PERMS), ctrl.submitBudget);
router.post('/:id/decide', requirePermission(...APPROVER_PERMS), validate(decideSchema), ctrl.decideBudget);
router.post('/:id/close', requirePermission(...APPROVER_PERMS), validate(closeSchema), ctrl.closeBudget);

router.post('/:id/reservations', requirePermission(...MAKER_PERMS), validate(reservationSchema), ctrl.createReservation);
router.post('/:id/reservations/:resId/decide', requirePermission(...APPROVER_PERMS), validate(decideSchema), ctrl.decideReservation);
router.post('/:id/reservations/:resId/settle', requirePermission(...MAKER_PERMS, ...APPROVER_PERMS), validate(settleSchema), ctrl.settleReservation);
router.post('/:id/reverse', requirePermission(...MAKER_PERMS, ...APPROVER_PERMS), validate(reverseSchema), ctrl.reverseActual);

router.post('/:id/revisions', requirePermission(...MAKER_PERMS), validate(revisionSchema), ctrl.createRevision);
router.post('/:id/revisions/:revId/decide', requirePermission(...APPROVER_PERMS), validate(decideSchema), ctrl.decideRevision);

router.post('/transfers', requirePermission(...MAKER_PERMS), validate(transferSchema), ctrl.createTransfer);
router.post('/:id/transfers/:transferId/decide', requirePermission(...APPROVER_PERMS), validate(decideSchema), ctrl.decideTransfer);

module.exports = router;
