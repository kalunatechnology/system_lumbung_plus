-- Migration V2: RBAC Multi-Role/Multi-Unit, Unit-Tree, PII Masking & SaaS
-- Jalankan dengan: npx prisma db execute --file prisma/migration_v2_rbac_saas.sql --schema prisma/schema.prisma
-- (atau sesuaikan saat reset DB development: npx prisma db push --force-reset)

-- 1. Tabel baru: subscription_plans
CREATE TABLE IF NOT EXISTS `subscription_plans` (
  `id` CHAR(36) NOT NULL,
  `code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `max_users` INT NOT NULL,
  `max_units` INT NOT NULL,
  `max_storage_gb` INT NOT NULL,
  `monthly_price` INT NOT NULL DEFAULT 0,
  `features` JSON NULL,
  `is_active` BOOLEAN NOT NULL DEFAULT true,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `subscription_plans_code_key`(`code`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. Tabel baru: organization_subscriptions
CREATE TABLE IF NOT EXISTS `organization_subscriptions` (
  `id` CHAR(36) NOT NULL,
  `organization_id` CHAR(36) NOT NULL,
  `plan_id` CHAR(36) NOT NULL,
  `status` ENUM('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'TRIAL',
  `custom_max_users` INT NULL,
  `custom_max_units` INT NULL,
  `custom_max_storage_gb` INT NULL,
  `used_storage_mb` INT NOT NULL DEFAULT 0,
  `starts_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `ends_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `organization_subscriptions_organization_id_key`(`organization_id`),
  INDEX `organization_subscriptions_plan_id_idx`(`plan_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `organization_subscriptions_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `organization_subscriptions_plan_id_fkey` FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. Modifikasi roles
ALTER TABLE `roles`
  ADD COLUMN `scope_level` ENUM('ORG', 'UNIT_TREE', 'UNIT', 'OWN') NOT NULL DEFAULT 'UNIT',
  ADD COLUMN `is_system` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `is_external` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `allow_pii` BOOLEAN NOT NULL DEFAULT false;

-- 4. Modifikasi org_units (materialized path & depth)
ALTER TABLE `org_units`
  ADD COLUMN `path` VARCHAR(512) NOT NULL DEFAULT '/',
  ADD COLUMN `depth` INT NOT NULL DEFAULT 0;

UPDATE `org_units` SET `path` = CONCAT('/', `code`, '/'), `depth` = 0 WHERE `parent_id` IS NULL;
UPDATE `org_units` c
  JOIN `org_units` p ON c.`parent_id` = p.`id`
  SET c.`path` = CONCAT('/', p.`code`, '/', c.`code`, '/'), c.`depth` = 1;

CREATE INDEX `org_units_organization_id_path_idx` ON `org_units`(`organization_id`, `path`(191));

-- 5. Modifikasi users: tambah platform_role & expires_at, migrasi dari is_platform_owner
ALTER TABLE `users`
  ADD COLUMN `platform_role` ENUM('NONE', 'PLATFORM_OWNER', 'PLATFORM_SUPPORT', 'BILLING_ADMIN') NOT NULL DEFAULT 'NONE',
  ADD COLUMN `expires_at` DATETIME(3) NULL;

UPDATE `users` SET `platform_role` = 'PLATFORM_OWNER' WHERE `is_platform_owner` = true;
CREATE INDEX `users_platform_role_idx` ON `users`(`platform_role`);

-- 6. Tabel baru: user_roles & user_unit_scopes
CREATE TABLE IF NOT EXISTS `user_roles` (
  `id` CHAR(36) NOT NULL,
  `organization_id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `role_id` CHAR(36) NOT NULL,
  `scope_override` ENUM('ORG', 'UNIT_TREE', 'UNIT', 'OWN') NULL,
  `is_primary` BOOLEAN NOT NULL DEFAULT false,
  `expires_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `user_roles_user_id_role_id_key`(`user_id`, `role_id`),
  INDEX `user_roles_organization_id_user_id_idx`(`organization_id`, `user_id`),
  INDEX `user_roles_role_id_idx`(`role_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `user_roles_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_roles_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_roles_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_unit_scopes` (
  `id` CHAR(36) NOT NULL,
  `organization_id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `unit_id` CHAR(36) NOT NULL,
  `role_id` CHAR(36) NULL,
  `include_children` BOOLEAN NOT NULL DEFAULT true,
  `is_primary` BOOLEAN NOT NULL DEFAULT false,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `user_unit_scopes_user_id_unit_id_role_id_key`(`user_id`, `unit_id`, `role_id`),
  INDEX `user_unit_scopes_organization_id_user_id_idx`(`organization_id`, `user_id`),
  INDEX `user_unit_scopes_unit_id_idx`(`unit_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `user_unit_scopes_organization_id_fkey` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_unit_scopes_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_unit_scopes_unit_id_fkey` FOREIGN KEY (`unit_id`) REFERENCES `org_units`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_unit_scopes_role_id_fkey` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 7. Migrasi data eksisting users.role_id & users.unit_id ke user_roles & user_unit_scopes
INSERT INTO `user_roles` (`id`, `organization_id`, `user_id`, `role_id`, `is_primary`)
SELECT UUID(), `organization_id`, `id`, `role_id`, true
FROM `users`
WHERE `organization_id` IS NOT NULL AND `role_id` IS NOT NULL;

INSERT INTO `user_unit_scopes` (`id`, `organization_id`, `user_id`, `unit_id`, `role_id`, `include_children`, `is_primary`)
SELECT UUID(), `organization_id`, `id`, `unit_id`, `role_id`, true, true
FROM `users`
WHERE `organization_id` IS NOT NULL AND `unit_id` IS NOT NULL;

-- Hapus kolom tunggal lama pada users setelah data berpindah
ALTER TABLE `users`
  DROP FOREIGN KEY `users_role_id_fkey`,
  DROP FOREIGN KEY `users_unit_id_fkey`,
  DROP INDEX `users_role_id_idx`,
  DROP INDEX `users_unit_id_idx`,
  DROP COLUMN `role_id`,
  DROP COLUMN `unit_id`,
  DROP COLUMN `is_platform_owner`;

-- 8. Tabel baru: impersonation_sessions
CREATE TABLE IF NOT EXISTS `impersonation_sessions` (
  `id` CHAR(36) NOT NULL,
  `platform_user_id` CHAR(36) NOT NULL,
  `target_user_id` CHAR(36) NOT NULL,
  `target_org_id` CHAR(36) NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `ended_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `impersonation_sessions_platform_user_id_idx`(`platform_user_id`),
  INDEX `impersonation_sessions_target_org_id_idx`(`target_org_id`),
  PRIMARY KEY (`id`),
  CONSTRAINT `impersonation_sessions_platform_user_id_fkey` FOREIGN KEY (`platform_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `impersonation_sessions_target_user_id_fkey` FOREIGN KEY (`target_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `impersonation_sessions_target_org_id_fkey` FOREIGN KEY (`target_org_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 9. Modifikasi data_records
ALTER TABLE `data_records`
  ADD COLUMN `contains_pii` BOOLEAN NOT NULL DEFAULT false;

UPDATE `data_records` SET `category` = 'GENERAL' WHERE `category` NOT IN ('BUDGET', 'RESIDENT', 'GENERAL');
UPDATE `data_records` SET `contains_pii` = true WHERE `category` = 'RESIDENT';

ALTER TABLE `data_records`
  MODIFY COLUMN `category` ENUM('BUDGET', 'RESIDENT', 'GENERAL') NOT NULL DEFAULT 'GENERAL';

-- 10. Modifikasi audit_logs
ALTER TABLE `audit_logs`
  ADD COLUMN `impersonator_id` CHAR(36) NULL,
  ADD INDEX `audit_logs_impersonator_id_idx`(`impersonator_id`),
  ADD CONSTRAINT `audit_logs_impersonator_id_fkey` FOREIGN KEY (`impersonator_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
