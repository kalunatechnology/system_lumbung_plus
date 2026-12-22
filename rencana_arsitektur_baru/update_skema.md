// ============================================================================

// PROPOSED PRISMA SCHEMA V3 (MySQL-Compatible — Prisma 5.22.0)

// Mempertahankan seluruh model eksisting system_lumbung_plus-master

// dan menambahkan domain Enterprise Regional Campaign Management System:

//   - GeoVersion & GeographicArea (Kepmendagri SCD Type 2)

//   - Campaign, CampaignRegion, CampaignTarget, CampaignActivity

//   - Team, TeamMember, ActivityAssignment

//   - FieldExecution, FieldEvidence, IssueIncident

//   - CampaignBudget, CampaignExpense (immutable ledger + reversal)

//   - Approval (generic maker-checker)

//   - SyncOperation (offline-first idempotency)

//   - ConsentRecord (UU PDP / PP No. 33 Tahun 2026)

// ============================================================================



generator client {

  provider = "prisma-client-js"

}



datasource db {

  provider = "mysql"

  url      = env("DATABASE_URL")

}



// ---------------------------------------------------------------------------

// ENUMS EKSISTING + V3

// ---------------------------------------------------------------------------



enum OrganizationStatus {

  ACTIVE

  SUSPENDED

  TRIAL

}



enum PlatformRole {

  NONE

  PLATFORM_OWNER

  PLATFORM_SUPPORT

  BILLING_ADMIN

}



enum ScopeLevel {

  ORG

  UNIT_TREE

  UNIT

  OWN

}



enum SubscriptionStatus {

  TRIAL

  ACTIVE

  PAST_DUE

  CANCELLED

  EXPIRED

}



enum DataRecordCategory {

  BUDGET

  RESIDENT

  GENERAL

}



enum TaskStatus {

  TODO

  IN_PROGRESS

  DONE

  CANCELLED

}



enum ReportStatus {

  DRAFT

  SUBMITTED

  REVISION

  VALIDATED

  VERIFIED

}



enum GeoLevel {

  PROVINCE

  REGENCY_CITY

  DISTRICT

  VILLAGE

}



enum CampaignStatus {

  CREATION

  PLANNING

  CONFIGURED

  REGIONAL_ASSIGNED

  UNIT_ASSIGNED

  TEAM_FORMED

  ACTIVITY_PLANNED

  EXECUTION

  REPORTING

  MONITORING

  EVALUATION

  CLOSED

  CANCELLED

}



enum RegionAssignmentStatus {

  ASSIGNED

  ACTIVE

  COMPLETED

  INACTIVE

}



enum ActivityStatus {

  DRAFT

  PENDING_APPROVAL

  APPROVED

  IN_PROGRESS

  COMPLETED

  CANCELLED

}



enum ExecutionStatus {

  CHECKED_IN

  CHECKED_OUT

  CANCELLED

}



enum EvidenceReviewStatus {

  PENDING

  ACCEPTED

  FLAGGED

  REJECTED

}



enum IssueSeverity {

  LOW

  MEDIUM

  HIGH

  CRITICAL

}



enum IssueStatus {

  OPEN

  IN_PROGRESS

  RESOLVED

  CLOSED

}



enum TargetLevel {

  CAMPAIGN

  REGION

  UNIT

  ACTIVITY

}



enum AggregationMode {

  SUM

  COUNT_DISTINCT

  WEIGHTED_RATIO

}



enum ExpenseStatus {

  DRAFT

  PENDING_APPROVAL

  POSTED

  REVERSED

  REJECTED

}



enum ApprovalStatus {

  PENDING

  APPROVED

  REJECTED

  CANCELLED

}



enum SyncStatus {

  RECEIVED

  PROCESSED

  CONFLICT

  FAILED

}



enum ConsentStatus {

  GRANTED

  WITHDRAWN

  EXPIRED

}



// ---------------------------------------------------------------------------

// 1. PLATFORM & TENANT CORE (EKSISTING)

// ---------------------------------------------------------------------------



model SubscriptionPlan {

  id           String   @id @default(uuid()) @db.Char(36)

  code         String   @unique @db.VarChar(64)

  name         String   @db.VarChar(191)

  maxUsers     Int      @map("max_users")

  maxUnits     Int      @map("max_units")

  maxStorageGb Int      @map("max_storage_gb")

  monthlyPrice Int      @default(0) @map("monthly_price")

  features     Json?

  isActive     Boolean  @default(true) @map("is_active")

  createdAt    DateTime @default(now()) @map("created_at")

  updatedAt    DateTime @updatedAt @map("updated_at")



  subscriptions OrganizationSubscription[]



  @@map("subscription_plans")

}



model Organization {

  id        String             @id @default(uuid()) @db.Char(36)

  code      String             @unique @db.VarChar(64)

  name      String             @db.VarChar(191)

  status    OrganizationStatus @default(ACTIVE)

  createdAt DateTime           @default(now()) @map("created_at")

  updatedAt DateTime           @updatedAt @map("updated_at")



  subscription     OrganizationSubscription?

  impersonations   ImpersonationSession[]

  roles            Role[]

  orgUnits         OrgUnit[]

  users            User[]

  userRoles        UserRole[]

  userUnitScopes   UserUnitScope[]

  dataRecords      DataRecord[]

  events           Event[]

  tasks            Task[]

  resources        Resource[]

  resourceUsages   ResourceUsage[]

  fieldReports     FieldReport[]

  communications   Communication[]

  auditLogs        AuditLog[]

  // Relasi V3

  campaigns        Campaign[]

  campaignRegions  CampaignRegion[]

  campaignTargets  CampaignTarget[]

  activities       CampaignActivity[]

  teams            Team[]

  teamMembers      TeamMember[]

  fieldExecutions  FieldExecution[]

  fieldEvidences   FieldEvidence[]

  issues           IssueIncident[]

  budgets          CampaignBudget[]

  expenses         CampaignExpense[]

  approvals        Approval[]

  syncOperations   SyncOperation[]

  consentRecords   ConsentRecord[]



  @@map("organizations")

}



model OrganizationSubscription {

  id               String             @id @default(uuid()) @db.Char(36)

  organizationId   String             @unique @map("organization_id") @db.Char(36)

  planId           String             @map("plan_id") @db.Char(36)

  status           SubscriptionStatus @default(TRIAL)

  customMaxUsers   Int?               @map("custom_max_users")

  customMaxUnits   Int?               @map("custom_max_units")

  customMaxStorage Int?               @map("custom_max_storage_gb")

  usedStorageMb    Int                @default(0) @map("used_storage_mb")

  startsAt         DateTime           @default(now()) @map("starts_at")

  endsAt           DateTime?          @map("ends_at")

  createdAt        DateTime           @default(now()) @map("created_at")

  updatedAt        DateTime           @updatedAt @map("updated_at")



  organization Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  plan         SubscriptionPlan @relation(fields: [planId], references: [id], onDelete: Restrict)



  @@index([planId])

  @@map("organization_subscriptions")

}



model Role {

  id             String     @id @default(uuid()) @db.Char(36)

  organizationId String     @map("organization_id") @db.Char(36)

  code           String     @db.VarChar(64)

  name           String     @db.VarChar(191)

  scopeLevel     ScopeLevel @default(UNIT) @map("scope_level")

  isSystem       Boolean    @default(false) @map("is_system")

  isExternal     Boolean    @default(false) @map("is_external")

  allowPii       Boolean    @default(false) @map("allow_pii")

  permissions    Json

  createdAt      DateTime   @default(now()) @map("created_at")

  updatedAt      DateTime   @updatedAt @map("updated_at")



  organization   Organization    @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  userRoles      UserRole[]

  userUnitScopes UserUnitScope[]



  @@unique([organizationId, code])

  @@index([organizationId])

  @@map("roles")

}



model OrgUnit {

  id             String   @id @default(uuid()) @db.Char(36)

  organizationId String   @map("organization_id") @db.Char(36)

  parentId       String?  @map("parent_id") @db.Char(36)

  code           String   @db.VarChar(64)

  name           String   @db.VarChar(191)

  unitType       String   @map("unit_type") @db.VarChar(64)

  structureType  String   @default("TERRITORIAL_HUB") @map("structure_type") @db.VarChar(64)

  path           String   @db.VarChar(512)

  depth          Int      @default(0)

  isActive       Boolean  @default(true) @map("is_active")

  createdAt      DateTime @default(now()) @map("created_at")

  updatedAt      DateTime @updatedAt @map("updated_at")



  organization    Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  parent          OrgUnit?         @relation("OrgUnitHierarchy", fields: [parentId], references: [id], onDelete: SetNull)

  children        OrgUnit[]        @relation("OrgUnitHierarchy")

  userUnitScopes  UserUnitScope[]

  dataRecords     DataRecord[]

  events          Event[]

  tasks           Task[]

  resources       Resource[]

  fieldReports    FieldReport[]

  communications  Communication[]

  campaignRegions CampaignRegion[]

  teams           Team[]



  @@unique([organizationId, code])

  @@index([organizationId, path(length: 191)])

  @@index([parentId])

  @@map("org_units")

}



model User {

  id             String       @id @default(uuid()) @db.Char(36)

  organizationId String?      @map("organization_id") @db.Char(36)

  email          String       @unique @db.VarChar(191)

  passwordHash   String       @map("password_hash") @db.VarChar(255)

  fullName       String       @map("full_name") @db.VarChar(191)

  platformRole   PlatformRole @default(NONE) @map("platform_role")

  isActive       Boolean      @default(true) @map("is_active")

  expiresAt      DateTime?    @map("expires_at")

  createdAt      DateTime     @default(now()) @map("created_at")

  updatedAt      DateTime     @updatedAt @map("updated_at")



  organization Organization? @relation(fields: [organizationId], references: [id], onDelete: Cascade)



  userRoles              UserRole[]

  userUnitScopes         UserUnitScope[]

  impersonationsStarted  ImpersonationSession[] @relation("ImpersonatorUser")

  impersonationsTargeted ImpersonationSession[] @relation("ImpersonatedTargetUser")

  createdDataRecords     DataRecord[]           @relation("DataRecordCreator")

  picEvents              Event[]                @relation("EventPic")

  assignedTasks          Task[]                 @relation("TaskAssignee")

  recordedUsages         ResourceUsage[]        @relation("ResourceUsageRecorder")

  fieldReports           FieldReport[]          @relation("FieldReportAuthor")

  verifiedReports        FieldReport[]          @relation("FieldReportVerifier")

  sentCommunications     Communication[]        @relation("CommunicationSender")

  auditLogs              AuditLog[]             @relation("AuditActor")

  impersonatedAuditLogs  AuditLog[]             @relation("AuditImpersonator")

  // Relasi V3

  managedCampaigns       Campaign[]             @relation("CampaignManager")

  coordinatedRegions     CampaignRegion[]       @relation("RegionCoordinator")

  teamMemberships        TeamMember[]

  activityAssignments    ActivityAssignment[]

  fieldExecutions        FieldExecution[]

  reportedIssues         IssueIncident[]        @relation("IssueReporter")

  assignedIssues         IssueIncident[]        @relation("IssueAssignee")

  requestedApprovals     Approval[]             @relation("ApprovalRequester")

  decidedApprovals       Approval[]             @relation("ApprovalApprover")

  syncOperations         SyncOperation[]



  @@index([organizationId])

  @@index([platformRole])

  @@map("users")

}



model UserRole {

  id             String      @id @default(uuid()) @db.Char(36)

  organizationId String      @map("organization_id") @db.Char(36)

  userId         String      @map("user_id") @db.Char(36)

  roleId         String      @map("role_id") @db.Char(36)

  scopeOverride  ScopeLevel? @map("scope_override")

  isPrimary      Boolean     @default(false) @map("is_primary")

  expiresAt      DateTime?   @map("expires_at")

  createdAt      DateTime    @default(now()) @map("created_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  role         Role         @relation(fields: [roleId], references: [id], onDelete: Cascade)



  @@unique([userId, roleId])

  @@index([organizationId, userId])

  @@index([roleId])

  @@map("user_roles")

}



model UserUnitScope {

  id              String   @id @default(uuid()) @db.Char(36)

  organizationId  String   @map("organization_id") @db.Char(36)

  userId          String   @map("user_id") @db.Char(36)

  unitId          String   @map("unit_id") @db.Char(36)

  roleId          String?  @map("role_id") @db.Char(36)

  includeChildren Boolean  @default(true) @map("include_children")

  isPrimary       Boolean  @default(false) @map("is_primary")

  validFrom       DateTime @default(now()) @map("valid_from")

  validTo         DateTime? @map("valid_to")

  createdAt       DateTime @default(now()) @map("created_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  unit         OrgUnit      @relation(fields: [unitId], references: [id], onDelete: Cascade)

  role         Role?        @relation(fields: [roleId], references: [id], onDelete: SetNull)



  @@unique([userId, unitId, roleId])

  @@index([organizationId, userId])

  @@index([unitId])

  @@map("user_unit_scopes")

}



model ImpersonationSession {

  id             String    @id @default(uuid()) @db.Char(36)

  platformUserId String    @map("platform_user_id") @db.Char(36)

  targetUserId   String    @map("target_user_id") @db.Char(36)

  targetOrgId    String    @map("target_org_id") @db.Char(36)

  reason         String    @db.VarChar(255)

  expiresAt      DateTime  @map("expires_at")

  endedAt        DateTime? @map("ended_at")

  createdAt      DateTime  @default(now()) @map("created_at")



  platformUser User         @relation("ImpersonatorUser", fields: [platformUserId], references: [id], onDelete: Cascade)

  targetUser   User         @relation("ImpersonatedTargetUser", fields: [targetUserId], references: [id], onDelete: Cascade)

  targetOrg    Organization @relation(fields: [targetOrgId], references: [id], onDelete: Cascade)



  @@index([platformUserId])

  @@index([targetOrgId])

  @@map("impersonation_sessions")

}



// ---------------------------------------------------------------------------

// 2. WILAYAH ADMINISTRATIF BER-VERSI (KEPMENDAGRI SCD TYPE 2)

// ---------------------------------------------------------------------------



model GeoVersion {

  id          String    @id @default(uuid()) @db.Char(36)

  code        String    @unique @db.VarChar(64) // mis. "KEPMENDAGRI-2025-2430"

  name        String    @db.VarChar(191)

  effectiveAt DateTime  @map("effective_at")

  isActive    Boolean   @default(true) @map("is_active")

  createdAt   DateTime  @default(now()) @map("created_at")



  areas     GeographicArea[]

  campaigns Campaign[]



  @@map("geo_versions")

}



model GeographicArea {

  id             String   @id @default(uuid()) @db.Char(36)

  geoVersionId   String   @map("geo_version_id") @db.Char(36)

  parentId       String?  @map("parent_id") @db.Char(36)

  kemendagriCode String   @map("kemendagri_code") @db.VarChar(32)

  name           String   @db.VarChar(191)

  level          GeoLevel

  createdAt      DateTime @default(now()) @map("created_at")



  version         GeoVersion       @relation(fields: [geoVersionId], references: [id], onDelete: Restrict)

  parent          GeographicArea?  @relation("GeoHierarchy", fields: [parentId], references: [id], onDelete: SetNull)

  children        GeographicArea[] @relation("GeoHierarchy")

  campaignRegions CampaignRegion[]



  @@unique([geoVersionId, kemendagriCode])

  @@index([geoVersionId, level])

  @@index([parentId])

  @@map("geographic_areas")

}



// ---------------------------------------------------------------------------

// 3. DOMAIN KAMPANYE REGIONAL V3

// ---------------------------------------------------------------------------



model Campaign {

  id              String          @id @default(uuid()) @db.Char(36)

  organizationId  String          @map("organization_id") @db.Char(36)

  geoVersionId    String          @map("geo_version_id") @db.Char(36)

  managerId       String          @map("manager_id") @db.Char(36)

  code            String          @db.VarChar(64)

  name            String          @db.VarChar(191)

  description     String?         @db.Text

  status          CampaignStatus  @default(CREATION)

  aggregationMode AggregationMode @default(SUM) @map("aggregation_mode")

  periodStart     DateTime        @map("period_start")

  periodEnd       DateTime        @map("period_end")

  closedAt        DateTime?       @map("closed_at")

  createdAt       DateTime        @default(now()) @map("created_at")

  updatedAt       DateTime        @updatedAt @map("updated_at")



  organization Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  geoVersion   GeoVersion       @relation(fields: [geoVersionId], references: [id], onDelete: Restrict)

  manager      User             @relation("CampaignManager", fields: [managerId], references: [id], onDelete: Restrict)

  regions      CampaignRegion[]

  targets      CampaignTarget[]

  budgets      CampaignBudget[]

  teamMembers  TeamMember[]



  @@unique([organizationId, code])

  @@index([organizationId, status])

  @@map("campaigns")

}



model CampaignRegion {

  id               String                 @id @default(uuid()) @db.Char(36)

  organizationId   String                 @map("organization_id") @db.Char(36)

  campaignId       String                 @map("campaign_id") @db.Char(36)

  geographicAreaId String                 @map("geographic_area_id") @db.Char(36)

  orgUnitId        String?                @map("org_unit_id") @db.Char(36)

  coordinatorId    String                 @map("coordinator_id") @db.Char(36)

  geoCodeSnapshot  String                 @map("geo_code_snapshot") @db.VarChar(32)

  geoNameSnapshot  String                 @map("geo_name_snapshot") @db.VarChar(191)

  status           RegionAssignmentStatus @default(ASSIGNED)

  validFrom        DateTime               @default(now()) @map("valid_from")

  validTo          DateTime?              @map("valid_to")

  createdAt        DateTime               @default(now()) @map("created_at")

  updatedAt        DateTime               @updatedAt @map("updated_at")



  organization   Organization       @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  campaign       Campaign           @relation(fields: [campaignId], references: [id], onDelete: Cascade)

  geographicArea GeographicArea     @relation(fields: [geographicAreaId], references: [id], onDelete: Restrict)

  orgUnit        OrgUnit?           @relation(fields: [orgUnitId], references: [id], onDelete: SetNull)

  coordinator    User               @relation("RegionCoordinator", fields: [coordinatorId], references: [id], onDelete: Restrict)

  activities     CampaignActivity[]

  targets        CampaignTarget[]

  budgets        CampaignBudget[]

  issues         IssueIncident[]



  @@index([organizationId, campaignId, status])

  @@index([campaignId, geographicAreaId, validFrom])

  @@index([coordinatorId])

  @@map("campaign_regions")

}



model CampaignTarget {

  id               String          @id @default(uuid()) @db.Char(36)

  organizationId   String          @map("organization_id") @db.Char(36)

  campaignId       String          @map("campaign_id") @db.Char(36)

  campaignRegionId String?         @map("campaign_region_id") @db.Char(36)

  parentTargetId   String?         @map("parent_target_id") @db.Char(36)

  level            TargetLevel

  metricName       String          @map("metric_name") @db.VarChar(120)

  unitMeasure      String          @map("unit_measure") @db.VarChar(50)

  isAdditive       Boolean         @default(true) @map("is_additive")

  aggregationMode  AggregationMode @default(SUM) @map("aggregation_mode")

  targetValue      Decimal         @map("target_value") @db.Decimal(18, 2)

  capValue         Decimal?        @map("cap_value") @db.Decimal(18, 2)

  versionNo        Int             @default(1) @map("version_no")

  createdAt        DateTime        @default(now()) @map("created_at")



  organization   Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  campaign       Campaign         @relation(fields: [campaignId], references: [id], onDelete: Cascade)

  campaignRegion CampaignRegion?  @relation(fields: [campaignRegionId], references: [id], onDelete: SetNull)

  parentTarget   CampaignTarget?  @relation("TargetRollup", fields: [parentTargetId], references: [id], onDelete: SetNull)

  childTargets   CampaignTarget[] @relation("TargetRollup")



  @@index([organizationId, campaignId, level])

  @@index([parentTargetId])

  @@map("campaign_targets")

}



model CampaignActivity {

  id               String         @id @default(uuid()) @db.Char(36)

  organizationId   String         @map("organization_id") @db.Char(36)

  campaignRegionId String         @map("campaign_region_id") @db.Char(36)

  title            String         @db.VarChar(191)

  locationName     String?        @map("location_name") @db.VarChar(255)

  plannedLat       Decimal?       @map("planned_lat") @db.Decimal(10, 7)

  plannedLng       Decimal?       @map("planned_lng") @db.Decimal(10, 7)

  scheduledStart   DateTime       @map("scheduled_start")

  scheduledEnd     DateTime?      @map("scheduled_end")

  status           ActivityStatus @default(DRAFT)

  targetQty        Decimal?       @map("target_qty") @db.Decimal(18, 2)

  notes            String?        @db.Text

  createdAt        DateTime       @default(now()) @map("created_at")

  updatedAt        DateTime       @updatedAt @map("updated_at")



  organization   Organization         @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  campaignRegion CampaignRegion       @relation(fields: [campaignRegionId], references: [id], onDelete: Cascade)

  assignments    ActivityAssignment[]

  executions     FieldExecution[]

  issues         IssueIncident[]



  @@index([organizationId, status, scheduledStart])

  @@index([campaignRegionId])

  @@map("campaign_activities")

}



model Team {

  id             String   @id @default(uuid()) @db.Char(36)

  organizationId String   @map("organization_id") @db.Char(36)

  orgUnitId      String   @map("org_unit_id") @db.Char(36)

  code           String   @db.VarChar(64)

  name           String   @db.VarChar(191)

  isActive       Boolean  @default(true) @map("is_active")

  createdAt      DateTime @default(now()) @map("created_at")



  organization Organization         @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  orgUnit      OrgUnit              @relation(fields: [orgUnitId], references: [id], onDelete: Restrict)

  members      TeamMember[]

  assignments  ActivityAssignment[]



  @@unique([organizationId, code])

  @@index([orgUnitId])

  @@map("teams")

}



model TeamMember {

  id             String    @id @default(uuid()) @db.Char(36)

  organizationId String    @map("organization_id") @db.Char(36)

  teamId         String    @map("team_id") @db.Char(36)

  userId         String    @map("user_id") @db.Char(36)

  campaignId     String    @map("campaign_id") @db.Char(36)

  roleLabel      String    @default("MEMBER") @map("role_label") @db.VarChar(64)

  isActive       Boolean   @default(true) @map("is_active")

  validFrom      DateTime  @default(now()) @map("valid_from")

  validTo        DateTime? @map("valid_to")

  createdAt      DateTime  @default(now()) @map("created_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  team         Team         @relation(fields: [teamId], references: [id], onDelete: Cascade)

  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  campaign     Campaign     @relation(fields: [campaignId], references: [id], onDelete: Cascade)



  // MySQL: validasi anti-overlap interval [validFrom, validTo) di service dalam $transaction + SELECT FOR UPDATE

  @@index([organizationId, userId, campaignId, isActive])

  @@index([teamId])

  @@map("team_members")

}



model ActivityAssignment {

  id          String    @id @default(uuid()) @db.Char(36)

  activityId  String    @map("activity_id") @db.Char(36)

  teamId      String?   @map("team_id") @db.Char(36)

  userId      String?   @map("user_id") @db.Char(36)

  confirmedAt DateTime? @map("confirmed_at")

  createdAt   DateTime  @default(now()) @map("created_at")



  activity CampaignActivity @relation(fields: [activityId], references: [id], onDelete: Cascade)

  team     Team?            @relation(fields: [teamId], references: [id], onDelete: SetNull)

  user     User?            @relation(fields: [userId], references: [id], onDelete: SetNull)



  @@index([activityId])

  @@index([userId])

  @@map("activity_assignments")

}



// ---------------------------------------------------------------------------

// 4. EKSEKUSI LAPANGAN, BUKTI, KENDALA & SYNC OFFLINE

// ---------------------------------------------------------------------------



model FieldExecution {

  id               String          @id @default(uuid()) @db.Char(36)

  organizationId   String          @map("organization_id") @db.Char(36)

  activityId       String          @map("activity_id") @db.Char(36)

  userId           String          @map("user_id") @db.Char(36)

  clientMutationId String          @unique @map("client_mutation_id") @db.VarChar(64)

  status           ExecutionStatus @default(CHECKED_IN)

  checkInAt        DateTime        @map("check_in_at")

  checkOutAt       DateTime?       @map("check_out_at")

  checkInLat       Decimal?        @map("check_in_lat") @db.Decimal(10, 7)

  checkInLng       Decimal?        @map("check_in_lng") @db.Decimal(10, 7)

  deviceCapturedAt DateTime?       @map("device_captured_at")

  actualQty        Decimal?        @map("actual_qty") @db.Decimal(18, 2)

  notes            String?         @db.Text

  createdAt        DateTime        @default(now()) @map("created_at")



  organization Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  activity     CampaignActivity @relation(fields: [activityId], references: [id], onDelete: Cascade)

  officer      User             @relation(fields: [userId], references: [id], onDelete: Restrict)

  evidences    FieldEvidence[]



  @@index([organizationId, activityId])

  @@index([userId])

  @@map("field_executions")

}



model FieldEvidence {

  id             String               @id @default(uuid()) @db.Char(36)

  organizationId String               @map("organization_id") @db.Char(36)

  executionId    String               @map("execution_id") @db.Char(36)

  storageKey     String               @map("storage_key") @db.VarChar(512)

  mimeType       String               @map("mime_type") @db.VarChar(100)

  fileSizeBytes  Int                  @map("file_size_bytes")

  sha256Hash     String               @map("sha256_hash") @db.Char(64)

  exifStripped   Boolean              @default(false) @map("exif_stripped")

  trustScore     Decimal?             @map("trust_score") @db.Decimal(5, 2)

  reviewStatus   EvidenceReviewStatus @default(PENDING) @map("review_status")

  retentionUntil DateTime?            @map("retention_until")

  createdAt      DateTime             @default(now()) @map("created_at")



  organization Organization   @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  execution    FieldExecution @relation(fields: [executionId], references: [id], onDelete: Cascade)



  @@index([organizationId, reviewStatus])

  @@index([executionId])

  @@map("field_evidences")

}



model IssueIncident {

  id               String        @id @default(uuid()) @db.Char(36)

  organizationId   String        @map("organization_id") @db.Char(36)

  campaignRegionId String        @map("campaign_region_id") @db.Char(36)

  activityId       String?       @map("activity_id") @db.Char(36)

  reporterId       String        @map("reporter_id") @db.Char(36)

  assigneeId       String?       @map("assignee_id") @db.Char(36)

  category         String        @db.VarChar(64)

  severity         IssueSeverity @default(MEDIUM)

  status           IssueStatus   @default(OPEN)

  description      String        @db.Text

  resolutionNote   String?       @map("resolution_note") @db.Text

  slaDueAt         DateTime?     @map("sla_due_at")

  resolvedAt       DateTime?     @map("resolved_at")

  createdAt        DateTime      @default(now()) @map("created_at")

  updatedAt        DateTime      @updatedAt @map("updated_at")



  organization   Organization      @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  campaignRegion CampaignRegion    @relation(fields: [campaignRegionId], references: [id], onDelete: Cascade)

  activity       CampaignActivity? @relation(fields: [activityId], references: [id], onDelete: SetNull)

  reporter       User              @relation("IssueReporter", fields: [reporterId], references: [id], onDelete: Restrict)

  assignee       User?             @relation("IssueAssignee", fields: [assigneeId], references: [id], onDelete: SetNull)



  @@index([organizationId, status, severity])

  @@index([campaignRegionId])

  @@map("issue_incidents")

}



// ---------------------------------------------------------------------------

// 5. ANGGARAN (LEDGER), APPROVAL GENERIK, SYNC & UU PDP

// ---------------------------------------------------------------------------



model CampaignBudget {

  id               String   @id @default(uuid()) @db.Char(36)

  organizationId   String   @map("organization_id") @db.Char(36)

  campaignId       String   @map("campaign_id") @db.Char(36)

  campaignRegionId String?  @map("campaign_region_id") @db.Char(36)

  accountCode      String   @map("account_code") @db.VarChar(64)

  name             String   @db.VarChar(191)

  allocatedAmount  Decimal  @map("allocated_amount") @db.Decimal(18, 2)

  createdAt        DateTime @default(now()) @map("created_at")

  updatedAt        DateTime @updatedAt @map("updated_at")



  organization   Organization      @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  campaign       Campaign          @relation(fields: [campaignId], references: [id], onDelete: Cascade)

  campaignRegion CampaignRegion?   @relation(fields: [campaignRegionId], references: [id], onDelete: SetNull)

  expenses       CampaignExpense[]



  @@index([organizationId, campaignId])

  @@map("campaign_budgets")

}



model CampaignExpense {

  id             String        @id @default(uuid()) @db.Char(36)

  organizationId String        @map("organization_id") @db.Char(36)

  budgetId       String        @map("budget_id") @db.Char(36)

  reversalOfId   String?       @map("reversal_of_id") @db.Char(36)

  amount         Decimal       @db.Decimal(18, 2)

  description    String        @db.VarChar(255)

  status         ExpenseStatus @default(DRAFT)

  postedAt       DateTime?     @map("posted_at")

  createdAt      DateTime      @default(now()) @map("created_at")



  organization Organization      @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  budget       CampaignBudget    @relation(fields: [budgetId], references: [id], onDelete: Restrict)

  reversalOf   CampaignExpense?  @relation("ExpenseReversal", fields: [reversalOfId], references: [id], onDelete: SetNull)

  reversals    CampaignExpense[] @relation("ExpenseReversal")



  @@index([organizationId, budgetId, status])

  @@map("campaign_expenses")

}



model Approval {

  id             String         @id @default(uuid()) @db.Char(36)

  organizationId String         @map("organization_id") @db.Char(36)

  entityType     String         @map("entity_type") @db.VarChar(64)

  entityId       String         @map("entity_id") @db.Char(36)

  stepNo         Int            @default(1) @map("step_no")

  requesterId    String         @map("requester_id") @db.Char(36)

  approverId     String?        @map("approver_id") @db.Char(36)

  status         ApprovalStatus @default(PENDING)

  decisionNote   String?        @map("decision_note") @db.Text

  decidedAt      DateTime?      @map("decided_at")

  createdAt      DateTime       @default(now()) @map("created_at")



  // Wajib divalidasi di service & MySQL CHECK: approverId IS NULL OR approverId <> requesterId

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  requester    User         @relation("ApprovalRequester", fields: [requesterId], references: [id], onDelete: Restrict)

  approver     User?        @relation("ApprovalApprover", fields: [approverId], references: [id], onDelete: SetNull)



  @@unique([entityType, entityId, stepNo])

  @@index([organizationId, status])

  @@map("approvals")

}



model SyncOperation {

  id               String     @id @default(uuid()) @db.Char(36)

  organizationId   String     @map("organization_id") @db.Char(36)

  userId           String     @map("user_id") @db.Char(36)

  clientMutationId String     @unique @map("client_mutation_id") @db.VarChar(64)

  operationType    String     @map("operation_type") @db.VarChar(64)

  status           SyncStatus @default(RECEIVED)

  errorMessage     String?    @map("error_message") @db.VarChar(255)

  receivedAt       DateTime   @default(now()) @map("received_at")

  processedAt      DateTime?  @map("processed_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  user         User         @relation(fields: [userId], references: [id], onDelete: Restrict)



  @@index([organizationId, status])

  @@map("sync_operations")

}



model ConsentRecord {

  id             String        @id @default(uuid()) @db.Char(36)

  organizationId String        @map("organization_id") @db.Char(36)

  subjectToken   String        @map("subject_token") @db.VarChar(128)

  purpose        String        @db.VarChar(120)

  legalBasis     String        @map("legal_basis") @db.VarChar(64)

  status         ConsentStatus @default(GRANTED)

  grantedAt      DateTime      @default(now()) @map("granted_at")

  withdrawnAt    DateTime?     @map("withdrawn_at")

  slaDueAt       DateTime?     @map("sla_due_at") // withdrawnAt + 72 jam (PP 33/2026)



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)



  @@index([organizationId, subjectToken, status])

  @@map("consent_records")

}



// ---------------------------------------------------------------------------

// 6. OPERASIONAL LEGACY & AUDIT (EKSISTING — DIPERTAHANKAN)

// ---------------------------------------------------------------------------



model DataRecord {

  id             String             @id @default(uuid()) @db.Char(36)

  organizationId String             @map("organization_id") @db.Char(36)

  unitId         String?            @map("unit_id") @db.Char(36)

  createdBy      String             @map("created_by") @db.Char(36)

  category       DataRecordCategory @default(GENERAL)

  containsPii    Boolean            @default(false) @map("contains_pii")

  payload        Json

  createdAt      DateTime           @default(now()) @map("created_at")

  updatedAt      DateTime           @updatedAt @map("updated_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  unit         OrgUnit?     @relation(fields: [unitId], references: [id], onDelete: SetNull)

  creator      User         @relation("DataRecordCreator", fields: [createdBy], references: [id], onDelete: Restrict)



  @@index([organizationId, category])

  @@index([unitId])

  @@map("data_records")

}



model Event {

  id             String    @id @default(uuid()) @db.Char(36)

  organizationId String    @map("organization_id") @db.Char(36)

  unitId         String?   @map("unit_id") @db.Char(36)

  picUserId      String    @map("pic_user_id") @db.Char(36)

  title          String    @db.VarChar(191)

  location       String?   @db.VarChar(255)

  startAt        DateTime  @map("start_at")

  endAt          DateTime? @map("end_at")

  description    String?   @db.Text

  createdAt      DateTime  @default(now()) @map("created_at")

  updatedAt      DateTime  @updatedAt @map("updated_at")



  organization   Organization    @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  unit           OrgUnit?        @relation(fields: [unitId], references: [id], onDelete: SetNull)

  picUser        User            @relation("EventPic", fields: [picUserId], references: [id], onDelete: Restrict)

  tasks          Task[]

  resourceUsages ResourceUsage[]

  fieldReports   FieldReport[]



  @@index([organizationId, startAt])

  @@index([unitId])

  @@map("events")

}



model Task {

  id             String     @id @default(uuid()) @db.Char(36)

  organizationId String     @map("organization_id") @db.Char(36)

  unitId         String?    @map("unit_id") @db.Char(36)

  assigneeId     String?    @map("assignee_id") @db.Char(36)

  eventId        String?    @map("event_id") @db.Char(36)

  title          String     @db.VarChar(191)

  description    String?    @db.Text

  dueAt          DateTime?  @map("due_at")

  status         TaskStatus @default(TODO)

  createdAt      DateTime   @default(now()) @map("created_at")

  updatedAt      DateTime   @updatedAt @map("updated_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  unit         OrgUnit?     @relation(fields: [unitId], references: [id], onDelete: SetNull)

  assignee     User?        @relation("TaskAssignee", fields: [assigneeId], references: [id], onDelete: SetNull)

  event        Event?       @relation(fields: [eventId], references: [id], onDelete: SetNull)



  @@index([organizationId, status])

  @@index([assigneeId])

  @@index([eventId])

  @@map("tasks")

}



model Resource {

  id             String   @id @default(uuid()) @db.Char(36)

  organizationId String   @map("organization_id") @db.Char(36)

  unitId         String?  @map("unit_id") @db.Char(36)

  name           String   @db.VarChar(191)

  category       String   @db.VarChar(100)

  stockQty       Int      @default(0) @map("stock_qty")

  unitMeasure    String   @map("unit_measure") @db.VarChar(50)

  createdAt      DateTime @default(now()) @map("created_at")

  updatedAt      DateTime @updatedAt @map("updated_at")



  organization Organization    @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  unit         OrgUnit?        @relation(fields: [unitId], references: [id], onDelete: SetNull)

  usages       ResourceUsage[]



  @@index([organizationId, category])

  @@index([unitId])

  @@map("resources")

}



model ResourceUsage {

  id             String   @id @default(uuid()) @db.Char(36)

  organizationId String   @map("organization_id") @db.Char(36)

  resourceId     String   @map("resource_id") @db.Char(36)

  eventId        String?  @map("event_id") @db.Char(36)

  recordedBy     String   @map("recorded_by") @db.Char(36)

  qtyUsed        Int      @map("qty_used")

  notes          String?  @db.VarChar(255)

  createdAt      DateTime @default(now()) @map("created_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  resource     Resource     @relation(fields: [resourceId], references: [id], onDelete: Cascade)

  event        Event?       @relation(fields: [eventId], references: [id], onDelete: SetNull)

  recorder     User         @relation("ResourceUsageRecorder", fields: [recordedBy], references: [id], onDelete: Restrict)



  @@index([organizationId])

  @@index([resourceId])

  @@index([eventId])

  @@map("resource_usages")

}



model FieldReport {

  id             String       @id @default(uuid()) @db.Char(36)

  organizationId String       @map("organization_id") @db.Char(36)

  unitId         String?      @map("unit_id") @db.Char(36)

  userId         String       @map("user_id") @db.Char(36)

  eventId        String?      @map("event_id") @db.Char(36)

  revisionNo     Int          @default(1) @map("revision_no")

  summary        String       @db.Text

  attachments    Json?

  status         ReportStatus @default(SUBMITTED)

  reviewNote     String?      @map("review_note") @db.Text

  verifiedBy     String?      @map("verified_by") @db.Char(36)

  verifiedAt     DateTime?    @map("verified_at")

  createdAt      DateTime     @default(now()) @map("created_at")

  updatedAt      DateTime     @updatedAt @map("updated_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  unit         OrgUnit?     @relation(fields: [unitId], references: [id], onDelete: SetNull)

  author       User         @relation("FieldReportAuthor", fields: [userId], references: [id], onDelete: Restrict)

  event        Event?       @relation(fields: [eventId], references: [id], onDelete: SetNull)

  verifier     User?        @relation("FieldReportVerifier", fields: [verifiedBy], references: [id], onDelete: SetNull)



  @@index([organizationId, status])

  @@index([unitId])

  @@index([userId])

  @@map("field_reports")

}



model Communication {

  id             String   @id @default(uuid()) @db.Char(36)

  organizationId String   @map("organization_id") @db.Char(36)

  senderId       String   @map("sender_id") @db.Char(36)

  targetUnitId   String?  @map("target_unit_id") @db.Char(36)

  title          String   @db.VarChar(191)

  message        String   @db.Text

  createdAt      DateTime @default(now()) @map("created_at")



  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  sender       User         @relation("CommunicationSender", fields: [senderId], references: [id], onDelete: Restrict)

  targetUnit   OrgUnit?     @relation(fields: [targetUnitId], references: [id], onDelete: SetNull)



  @@index([organizationId, createdAt])

  @@index([targetUnitId])

  @@map("communications")

}



model AuditLog {

  id             String   @id @default(uuid()) @db.Char(36)

  organizationId String?  @map("organization_id") @db.Char(36)

  actorId        String   @map("actor_id") @db.Char(36)

  impersonatorId String?  @map("impersonator_id") @db.Char(36)

  actorRoleCode  String?  @map("actor_role_code") @db.VarChar(64)

  action         String   @db.VarChar(100)

  entityName     String   @map("entity_name") @db.VarChar(100)

  entityId       String   @map("entity_id") @db.VarChar(64)

  metadata       Json?

  createdAt      DateTime @default(now()) @map("created_at")



  organization Organization? @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  actor        User          @relation("AuditActor", fields: [actorId], references: [id], onDelete: Restrict)

  impersonator User?         @relation("AuditImpersonator", fields: [impersonatorId], references: [id], onDelete: SetNull)



  @@index([organizationId, createdAt])

  @@index([entityName, entityId])

  @@index([impersonatorId])

  @@map("audit_logs")

}

