# Lumbung Plus — Backend API (Express + Prisma + MySQL)

Backend multi-tenant untuk **Sistem Lumbung Plus**, disusun berdasarkan rancangan `erd.svg`, `c4 models.svg`, `use case.svg`, `bpmn.svg`, `sfd.svg`, dan `ui flow.svg`.

## Stack
- **Runtime**: Node.js (JavaScript)
- **Framework**: Express.js
- **ORM & DB**: Prisma + MySQL (dengan **Prisma Tenant Extension `$extends` + `AsyncLocalStorage`** untuk isolasi baris otomatis per `organization_id`)
- **Object Storage**: S3 / MinIO / Cloudflare R2 via **Presigned URL** (`STORAGE_DRIVER=s3`) atau fallback lokal (`STORAGE_DRIVER=local`) pada path `{organization_id}/media/*`
- **Auth & Isolasi Tenant**: JWT (`organization_id`, `roleCode`, `unitId`) + RBAC Middleware
- **Validasi**: Zod

## Cara Menjalankan (Manual di Terminal)

1. Masuk ke folder `backend`:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env` lalu sesuaikan `DATABASE_URL` MySQL Anda (pastikan database `lumbung_plus` sudah dibuat di MySQL):
   ```bash
   copy .env.example .env
   ```
4. Generate Prisma Client & jalankan migrasi database:
   ```bash
   npx prisma generate
   npx prisma migrate dev --name init
   ```
5. Jalankan seed data awal (Platform Owner + Demo Tenant + 5 Role + Akun Demo):
   ```bash
   npx prisma db seed
   ```
6. Jalankan server development:
   ```bash
   npm run dev
   ```

## Akun Demo Hasil Seed
Password default semua akun: `Password123!`
- **Platform Owner**: `owner@lumbungplus.id`
- **Super Admin**: `superadmin@demo.lumbungplus.id`
- **Administrator**: `admin@demo.lumbungplus.id`
- **Manajemen**: `manajemen@demo.lumbungplus.id`
- **Koordinator**: `koordinator@demo.lumbungplus.id`
- **Operator**: `operator@demo.lumbungplus.id`

## Ringkasan Endpoint
- `GET /health` — Healthcheck
- `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/change-password`
- `GET|POST /api/platform/orgs`, `GET|PATCH /api/platform/orgs/:id`, `GET /api/platform/audit`
- `GET|POST /api/admin/roles`, `PATCH /api/admin/roles/:id`
- `GET|POST /api/admin/units`, `PATCH /api/admin/units/:id`
- `GET|POST /api/admin/users`, `PATCH /api/admin/users/:id`
- `GET /api/admin/audit`
- `GET|POST /api/data`, `PATCH|DELETE /api/data/:id`
- `GET|POST /api/ops/events`, `PATCH /api/ops/events/:id`
- `GET|POST /api/ops/tasks`, `PATCH /api/ops/tasks/:id`, `PATCH /api/ops/tasks/:id/status`
- `GET|POST /api/ops/resources`, `PATCH /api/ops/resources/:id`, `GET|POST /api/ops/resources/usages`
- `GET|POST /api/reports`, `POST /api/reports/presign-upload`, `GET /api/reports/presign-download?key=...`, `POST /api/reports/upload`, `PATCH /api/reports/:id/resubmit`, `PATCH /api/reports/:id/verify`
- `GET|POST /api/communications`
- `GET /api/analytics/dashboard`, `GET /api/analytics/export?format=csv`
