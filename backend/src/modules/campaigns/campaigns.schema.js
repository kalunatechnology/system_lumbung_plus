const { z } = require('zod');

const CAMPAIGN_STATUS_VALUES = [
  'CREATION',
  'PLANNING',
  'CONFIGURED',
  'REGIONAL_ASSIGNED',
  'UNIT_ASSIGNED',
  'TEAM_FORMED',
  'ACTIVITY_PLANNED',
  'EXECUTION',
  'REPORTING',
  'MONITORING',
  'EVALUATION',
  'CLOSED',
  'CANCELLED',
];

const createCampaignSchema = z.object({
  code: z.string().min(2).max(64).trim(),
  name: z.string().min(3).max(191).trim(),
  description: z.string().nullable().optional(),
  status: z.enum(CAMPAIGN_STATUS_VALUES).optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  totalBudget: z.number().int().min(0).default(0),
});

const updateCampaignSchema = z.object({
  name: z.string().min(3).max(191).trim().optional(),
  description: z.string().nullable().optional(),
  status: z.enum(CAMPAIGN_STATUS_VALUES).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  totalBudget: z.number().int().min(0).optional(),
});

const createRegionSchema = z.object({
  unitId: z.string().uuid().nullable().optional(),
  coordinatorId: z.string().uuid().nullable().optional(),
  geoCode: z.string().min(1).max(32).trim(),
  geoName: z.string().min(2).max(191).trim(),
  allocatedBudget: z.number().int().min(0).default(0),
});

const createTargetSchema = z.object({
  campaignRegionId: z.string().uuid().nullable().optional(),
  unitId: z.string().uuid().nullable().optional(),
  level: z.enum(['CAMPAIGN', 'REGION', 'UNIT', 'ACTIVITY']).default('CAMPAIGN'),
  metricName: z.string().min(2).max(120).trim(),
  targetValue: z.number().int().positive(),
  achievedValue: z.number().int().min(0).default(0),
  unitLabel: z.string().min(1).max(50).default('orang'),
});

const createActivitySchema = z.object({
  campaignRegionId: z.string().uuid().nullable().optional(),
  unitId: z.string().uuid().nullable().optional(),
  picUserId: z.string().uuid().nullable().optional(),
  title: z.string().min(3).max(191).trim(),
  location: z.string().max(255).nullable().optional(),
  scheduledAt: z.string().datetime(),
  status: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(),
  notes: z.string().nullable().optional(),
});

const updateActivityStatusSchema = z.object({
  status: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
});

const checkInSchema = z.object({
  checkInLat: z.number().nullable().optional(),
  checkInLng: z.number().nullable().optional(),
  summary: z.string().nullable().optional(),
  evidences: z
    .array(
      z.object({
        fileKey: z.string().min(3).max(512),
        mimeType: z.string().min(3).max(100),
        caption: z.string().max(255).nullable().optional(),
      })
    )
    .optional(),
});

const checkOutSchema = z.object({
  summary: z.string().min(3).max(1000).optional(),
  evidences: z
    .array(
      z.object({
        fileKey: z.string().min(3).max(512),
        mimeType: z.string().min(3).max(100),
        caption: z.string().max(255).nullable().optional(),
      })
    )
    .optional(),
});

const createIssueSchema = z.object({
  campaignId: z.string().uuid().nullable().optional(),
  activityId: z.string().uuid().nullable().optional(),
  unitId: z.string().uuid().nullable().optional(),
  title: z.string().min(3).max(191).trim(),
  description: z.string().min(3),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
});

const updateIssueSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']).optional(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  resolutionNote: z.string().nullable().optional(),
});

const createApprovalSchema = z.object({
  entityType: z.string().min(2).max(64).trim(),
  entityId: z.string().min(2).max(64).trim(),
  notes: z.string().nullable().optional(),
});

const decideApprovalSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  decisionNote: z.string().max(500).nullable().optional(),
});

module.exports = {
  createCampaignSchema,
  updateCampaignSchema,
  createRegionSchema,
  createTargetSchema,
  createActivitySchema,
  updateActivityStatusSchema,
  checkInSchema,
  checkOutSchema,
  createIssueSchema,
  updateIssueSchema,
  createApprovalSchema,
  decideApprovalSchema,
};
