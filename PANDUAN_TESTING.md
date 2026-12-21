# Panduan Pengujian Lengkap V2 — Sistem Lumbung Plus (RBAC V2 & SaaS)

Dokumen ini berisi panduan menjalankan migrasi V2, daftar lengkap seluruh akun uji coba (Platform Staff, 11 Role Tenant, Multi-Role/Multi-Unit, dan 2 Organisasi), matriks permission, serta skenario pengujian **Multi-Tenant**, **Unit-Tree**, **PII Masking**, **Anti-Privilege Escalation**, **SaaS Quota**, dan **Impersonation**.

---

## 1. Persiapan & Migrasi V2 (Jalankan Manual di Terminal)

### A. Backend (`backend/`)
> Jika Anda baru saja memperbarui dari V1 ke V2 pada database development yang sudah ada, cara terbersih adalah reset & push ulang atau jalankan `migration_v2_rbac_saas.sql`:
```powershell
cd backend
npm install
npx prisma generate
# Opsi 1 (Migrasi dengan mempertahankan data lama):
# npx prisma db execute --file prisma/migration_v2_rbac_saas.sql --schema prisma/schema.prisma
# Opsi 2 (Reset bersih database development):
npx prisma db push --force-reset
npx prisma db seed
npm run dev
```
Server Backend berjalan di `http://localhost:4000` (`http://localhost:4000/health`).

### B. Frontend (`frontend/`)
Pastikan `frontend/.env.local` berisi:
```env
BACKEND_API_URL="http://127.0.0.1:4000"
```
Lalu jalankan:
```powershell
cd frontend
npm run dev
```
Aplikasi Web berjalan di `http://localhost:3000/login`.

---

## 2. Daftar Lengkap Akun Uji Coba V2

### A. Level Platform SaaS (Global — Lintas Organisasi)
| Nama | Email | Password | Platform Role | Kegunaan Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Platform Owner** | `owner@lumbungplus.id` | `Password123!` | `PLATFORM_OWNER` | Akses penuh platform: kelola tenant, onboarding org, paket SaaS (`plans`), kuota langganan, impersonation, dan audit global. |
| **Platform Support** | `support@lumbungplus.id` | `Password123!` | `PLATFORM_SUPPORT` | Membantu troubleshooting tenant lewat **Impersonation** (`POST /api/platform/impersonate`) & membaca detail org/audit. Tidak bisa membuat paket atau mengubah status billing. |
| **Billing Admin** | `billing@lumbungplus.id` | `Password123!` | `BILLING_ADMIN` | Mengelola paket langganan (`plans`), subscription/kuota tenant (`customMaxUsers`, `customMaxUnits`, `customMaxStorage`), dan status organisasi (`ACTIVE`/`SUSPENDED`). Tidak bisa melakukan impersonation. |

### B. Organisasi 1: `LUMBUNG-DEMO` (*Lumbung Plus Demo Org* — Paket `PRO`)
Unit-Tree: `/UNIT-PUSAT/` (depth 0) → `/UNIT-PUSAT/UNIT-JABAR/` (depth 1) → `/UNIT-PUSAT/UNIT-JABAR/UNIT-BANDUNG/` (depth 2), dan `/UNIT-PUSAT/UNIT-JATENG/` (depth 1).

| Nama | Email | Password | Role (`roleCode`) | Scope Level | Allow PII | Unit | Kegunaan Utama |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| **Rendra Wijaya** | `superadmin@demo.lumbungplus.id` | `Password123!` | `SUPER_ADMIN` | `ORG` | ✅ | Unit Pusat | Pemilik penuh organisasi (`*`). Kelola role sistem/custom, unit-tree, user, kuota internal, dan seluruh modul. |
| **Ayu Lestari** | `admin@demo.lumbungplus.id` | `Password123!` | `ADMINISTRATOR` | `ORG` | ✅ | Unit Pusat | Kelola unit, user (diblokir jika mencoba privilege escalation ke `SUPER_ADMIN`), data, event, & logistik. |
| **Rizky Maulana** | `adminwilayah@demo.lumbungplus.id` | `Password123!` | `ADMIN_WILAYAH` | `UNIT_TREE` | ✅ | Jawa Barat | Kelola sub-unit, user, agenda & logistik **khusus di cabang Jawa Barat & turunannya (Bandung)**; ditolak di Jawa Tengah. |
| **Siti Rahmawati** | `bendahara@demo.lumbungplus.id` | `Password123!` | `BENDAHARA` | `ORG` | ❌ | Unit Pusat | Khusus kelola & baca **Anggaran (`BUDGET`)**, dashboard & analitik. Ditolak di `RESIDENT`. |
| **Hendra Gunawan** | `logistik@demo.lumbungplus.id` | `Password123!` | `PIC_LOGISTIK` | `UNIT_TREE` | ❌ | Jawa Barat | Kelola aset & pemakaian logistik (`resources`) pada unit Jawa Barat & turunannya. |
| **Dewi Anggraini** | `verifier@demo.lumbungplus.id` | `Password123!` | `DATA_VERIFIER` | `UNIT_TREE` | ✅ | Jawa Barat | Kelola & verifikasi data penduduk (`RESIDENT`) termasuk PII asli pada cabang Jawa Barat. |
| **Dimas Putra** | `manajemen@demo.lumbungplus.id` | `Password123!` | `MANAJEMEN` | `ORG` | ❌ | Unit Pusat | Pantau dashboard, analitik, ekspor CSV (email termasking karena `allowPii: false`), baca anggaran & laporan. |
| **Nadia Permata** | `koordinator@demo.lumbungplus.id` | `Password123!` | `KOORDINATOR_WILAYAH` | `UNIT_TREE` | ✅ | Jawa Barat | Bagi tugas, kelola agenda/logistik, & verifikasi laporan lapangan di **Jawa Barat + Posko Bandung Raya** (tidak bisa verifikasi laporan Jawa Tengah). |
| **Fajar Pratama** | `operator@demo.lumbungplus.id` | `Password123!` | `OPERATOR` | `OWN` | ✅ | Posko Bandung Raya | Lihat & update tugas milik sendiri, baca `RESIDENT`, kirim & perbaiki laporan lapangan milik sendiri. Ditolak di `BUDGET`. |
| **Budi Santoso** | `auditor@demo.lumbungplus.id` | `Password123!` | `AUDITOR` *(Eksternal)* | `ORG` | ❌ | Unit Pusat | Baca dashboard, anggaran, laporan, dan **audit trail organisasi** (`audit:read`), dengan **PII termasking**. |
| **Mitra Nusantara** | `donor@demo.lumbungplus.id` | `Password123!` | `DONOR` *(Eksternal)* | `ORG` | ❌ | Unit Pusat | Hanya baca ringkasan dashboard & analitik (`dashboard:read`, `analytics:read`), tanpa akses PII/audit/operasional. |
| **Arif Hidayat** | `multirole@demo.lumbungplus.id` | `Password123!` | `KOORDINATOR_WILAYAH` + `PIC_LOGISTIK` | `UNIT_TREE` | ✅ | Jabar + Jateng | Contoh user **Multi-Role & Multi-Unit**: bisa berpindah konteks aktif via `POST /api/auth/switch-context`. |

### C. Organisasi 2: `NUSANTARA-ORG` (*Relawan Nusantara Sejahtera* — Paket `STARTER`)
| Nama | Email | Password | Role (`roleCode`) | Unit | Kegunaan Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Bima Sakti (Org 2)** | `superadmin@nusantara.lumbungplus.id` | `Password123!` | `SUPER_ADMIN` | Markas Pusat Nusantara | Super Admin Organisasi ke-2 (`Paket Pangan Makassar`, `Operasional Wilayah Timur`). |
| **Sari Dewi (Org 2)** | `operator@nusantara.lumbungplus.id` | `Password123!` | `OPERATOR` | Sulawesi Selatan | Operator lapangan Organisasi ke-2. |

---

## 3. Matriks Endpoint & Permission V2

| Modul | Endpoint | Permission Wajib | Scope / Guard Tambahan |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/switch-context` | JWT | Validasi `expiresAt` & kepemilikan `user_roles`/`user_unit_scopes` |
| **Platform** | `GET/POST/PATCH /api/platform/orgs`, `/plans`, `/orgs/:id/subscription` | `PLATFORM_OWNER` / `BILLING_ADMIN` / `PLATFORM_SUPPORT` | Granular per endpoint |
| **Impersonate** | `POST /api/platform/impersonate`, `POST /api/platform/impersonate/:id/end` | `PLATFORM_OWNER`, `PLATFORM_SUPPORT` | Catat `impersonator_id` di `audit_logs` |
| **Admin** | `GET/POST/PATCH /api/admin/roles`, `/units`, `/users`, `GET /audit` | `roles:*`, `units:*`, `users:*`, `audit:read` | `enforceOrgQuota` (`maxUsers`, `maxUnits`), Anti-Privilege Escalation, Unit-Tree `path` |
| **Data** | `GET/POST/PATCH/DELETE /api/data` | `budget:*` (`BUDGET`), `resident:*` (`RESIDENT`), `data:*` (`GENERAL`) | `buildScopeFilter` + `maskPiiRecord(row, allowPii)` |
| **Ops** | `GET/POST/PATCH /api/ops/events`, `/tasks`, `/resources`, `/resources/usages` | `events:*`, `tasks:*`, `resources:*` | `buildScopeFilter` (`UNIT_TREE` / `OWN`) |
| **Reports** | `GET/POST /api/reports`, `/upload`, `/presign-upload`, `/presign-download`, `PATCH /verify` | `reports:read*`, `reports:create`, `reports:verify` | `enforceOrgQuota(maxStorageGb)`, Unit-Tree verify guard |
| **Comms** | `GET/POST /api/communications` | `communications:read`, `communications:create` | Filter `targetUnitId` sesuai `allowedUnitIds` |
| **Analytics** | `GET /api/analytics/dashboard`, `GET /api/analytics/export` | `dashboard:read`, `analytics:read`, `analytics:export` | Scope filter + Masking email jika `!allowPii` |

---

## 4. Skenario Pengujian V2

### 1. Uji Isolasi Multi-Tenant (Termasuk Presigned Download)
- Login sebagai `superadmin@demo.lumbungplus.id` (`LUMBUNG-DEMO`) vs `superadmin@nusantara.lumbungplus.id` (`NUSANTARA-ORG`).
- Pastikan seluruh data (dashboard, logistik, anggaran, laporan, user) terpisah 100%.
- Uji `GET /api/reports/presign-download?key=<orgLain>/media/file.jpg` → harus ditolak `403`.

### 2. Uji Unit-Tree (`KOORDINATOR_WILAYAH` Jabar vs Jateng)
- Login sebagai `koordinator@demo.lumbungplus.id` (`KOORDINATOR_WILAYAH` di `UNIT-JABAR`, `includeChildren: true`).
- `GET /api/reports`: laporan di `UNIT-JABAR` dan `UNIT-BANDUNG` (turunannya) **tampil** dan bisa diverifikasi, sedangkan laporan di `UNIT-JATENG` **tidak tampil** dan jika dicoba `PATCH /api/reports/:id/verify` pada ID laporan Jateng → ditolak `404/403`.

### 3. Uji Pemisahan Modul Sensitif (`BUDGET` vs `RESIDENT`)
- Login sebagai `operator@demo.lumbungplus.id`: `GET /api/data?category=RESIDENT` **berhasil (200)**, tetapi `GET /api/data?category=BUDGET` ditolak **`403`**.
- Login sebagai `bendahara@demo.lumbungplus.id`: `GET /api/data?category=BUDGET` **berhasil (200)**, tetapi `GET /api/data?category=RESIDENT` ditolak **`403`**.

### 4. Uji PII Masking (`AUDITOR`, `MANAJEMEN`, `DONOR`)
- Login sebagai `verifier@demo.lumbungplus.id` (`allowPii: true`) → `nik` & `noHp` pada `RESIDENT` tampil utuh.
- Login sebagai `manajemen@demo.lumbungplus.id` atau `auditor@demo.lumbungplus.id` (`allowPii: false`) → saat ekspor laporan (`GET /api/analytics/export`), email author/verifier termasking `[TERMASKING]`.

### 5. Uji Multi-Role & Context Switcher
- Login sebagai `multirole@demo.lumbungplus.id` (punya role `KOORDINATOR_WILAYAH` & `PIC_LOGISTIK`, serta unit `UNIT-JABAR` & `UNIT-JATENG`).
- Panggil `POST /api/auth/switch-context` dengan `{ "roleId": "<id_PIC_LOGISTIK>" }` → JWT baru terbit dan `permissions` langsung menyempit hanya ke izin `PIC_LOGISTIK`.

### 6. Uji Anti-Privilege Escalation
- Login sebagai `admin@demo.lumbungplus.id` (`ADMINISTRATOR`, tidak punya `*`).
- Coba `POST /api/admin/users` atau `PATCH /api/admin/users/:id` dengan `roleId` milik `SUPER_ADMIN` → sistem menolak **`403 Privilege escalation ditolak`**.

### 7. Uji SaaS Quota & Impersonation Audit
- Login sebagai `billing@lumbungplus.id` → cek/ubah kuota paket `NUSANTARA-ORG` (`STARTER`). Jika jumlah user/unit melebihi `maxUsers`/`maxUnits`, `POST /api/admin/users` atau `/units` ditolak **`403 Kuota terlampaui`**.
- Login sebagai `support@lumbungplus.id` → panggil `POST /api/platform/impersonate` untuk `targetUserId` tenant, lakukan aksi di tenant memakai token impersonation, lalu cek `GET /api/admin/audit` → kolom `impersonatorId` terisi ID `support@lumbungplus.id`.
