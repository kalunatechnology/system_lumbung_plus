# Lumbung Plus — Backend API V2 (Express + Prisma + MySQL)

Backend multi-tenant V2 untuk **Sistem Lumbung Plus**, mendukung **Multi-Role**, **Multi-Unit & Unit-Tree (Materialized Path)**, **PII Masking**, **SaaS Plans & Quotas**, serta **Platform Impersonation Audit**.

## Stack
- **Runtime**: Node.js (JavaScript)
- **Framework**: Express.js
- **ORM & DB**: Prisma + MySQL (dengan **Prisma Tenant Extension `$extends` + `AsyncLocalStorage`** untuk isolasi baris otomatis per `organization_id`)
- **Object Storage**: S3 / MinIO / Cloudflare R2 via **Presigned URL** (`STORAGE_DRIVER=s3`) atau fallback lokal (`STORAGE_DRIVER=local`) pada path `{organization_id}/media/*`
- **Auth & Access Control**: JWT + `X-Active-Role-Id` + `buildScopeFilter` (`ORG` | `UNIT_TREE` | `UNIT` | `OWN`) + `maskPiiRecord` + `enforceOrgQuota`
- **Validasi**: Zod

## Cara Menjalankan (Manual di Terminal)

```powershell
cd backend
npm install
copy .env.example .env
# Edit backend\.env sesuai kredensial MySQL Anda
npx prisma generate
# Untuk database baru / reset development:
npx prisma db push --force-reset
# Atau jika migrasi dari V1:
# npx prisma db execute --file prisma/migration_v2_rbac_saas.sql --schema prisma/schema.prisma
npx prisma db seed
npm run dev
```

## Akun Demo Hasil Seed V2
Password default semua akun: `Password123!`
- **Platform**: `owner@lumbungplus.id` (`PLATFORM_OWNER`), `support@lumbungplus.id` (`PLATFORM_SUPPORT`), `billing@lumbungplus.id` (`BILLING_ADMIN`)
- **Organisasi 1 (`LUMBUNG-DEMO`)**: `superadmin@demo.lumbungplus.id`, `admin@demo.lumbungplus.id`, `adminwilayah@demo.lumbungplus.id`, `bendahara@demo.lumbungplus.id`, `logistik@demo.lumbungplus.id`, `verifier@demo.lumbungplus.id`, `manajemen@demo.lumbungplus.id`, `koordinator@demo.lumbungplus.id`, `operator@demo.lumbungplus.id`, `auditor@demo.lumbungplus.id`, `donor@demo.lumbungplus.id`, dan `multirole@demo.lumbungplus.id` (Multi-Role & Multi-Unit)
- **Organisasi 2 (`NUSANTARA-ORG`)**: `superadmin@nusantara.lumbungplus.id`, `operator@nusantara.lumbungplus.id`

## Ringkasan Endpoint V2
- `GET /health` — Healthcheck
- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/switch-context`, `PATCH /api/auth/change-password`
- `GET|POST /api/platform/orgs`, `GET|PATCH /api/platform/orgs/:id`, `GET|POST|PATCH /api/platform/plans`, `PATCH /api/platform/orgs/:id/subscription`, `POST /api/platform/impersonate`, `POST /api/platform/impersonate/:sessionId/end`, `GET /api/platform/audit`
- `GET|POST /api/admin/roles`, `PATCH /api/admin/roles/:id`
- `GET|POST /api/admin/units`, `PATCH /api/admin/units/:id`
- `GET|POST /api/admin/users`, `PATCH /api/admin/users/:id`
- `GET /api/admin/audit`
- `GET|POST /api/data`, `PATCH|DELETE /api/data/:id` (kategori: `BUDGET`, `RESIDENT`, `GENERAL`)
- `GET|POST /api/ops/events`, `PATCH /api/ops/events/:id`
- `GET|POST /api/ops/tasks`, `PATCH /api/ops/tasks/:id`, `PATCH /api/ops/tasks/:id/status`
- `GET|POST /api/ops/resources`, `PATCH /api/ops/resources/:id`, `GET|POST /api/ops/resources/usages`
- `GET|POST /api/reports`, `POST /api/reports/presign-upload`, `GET /api/reports/presign-download?key=...`, `POST /api/reports/upload`, `PATCH /api/reports/:id/resubmit`, `PATCH /api/reports/:id/verify`
- `GET|POST /api/communications`
- `GET /api/analytics/dashboard`, `GET /api/analytics/export?format=csv`
