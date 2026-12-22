# Rancangan Arsitektur & Peta Fungsi Sistem Kampanye — Lumbung Plus (MySQL)

> **Domain**: Sistem Manajemen Kampanye Politik & Operasi Lapangan Multi-Organisasi (*Multi-Tenant Regional Campaign Management*)
> **Stack Resmi (Final)**:
> - **Database Server**: **MySQL** (via Prisma 5.22.0 di `backend/prisma/schema.prisma`) — **satu-satunya database server**
> - **Backend API**: **Express.js 4** (`backend/src/`) — REST API untuk Web & Android
> - **Frontend Web**: **Next.js 16.4 (App Router)** + Tailwind CSS v4 (`frontend/`) — terhubung ke Express lewat BFF Proxy (`/api/backend/...`) + `httpOnly` cookie
> - **Aplikasi Mobile**: **Android** (simulasi alur di `uji_android/`) — memanggil endpoint Express yang sama (`/api/auth/*`, `/api/ops/*`, `/api/reports/*`, `/api/data/*`)

---

## 1. Penegasan Database (Menghilangkan Kebingungan SQLite / PostgreSQL)

| Teknologi | Status di Sistem Ini | Penjelasan Singkat |
| --- | --- | --- |
| **MySQL** | **AKTIF (Database Utama)** | Menyimpan seluruh data organisasi kampanye, user, role, unit/posko, agenda, tugas, logistik, anggaran, warga, dan laporan. |
| **SQLite (`better-sqlite3`)** | **TIDAK DIPAKAI di Web/Server** | Sisa template lama di `frontend/package.json`. Frontend tidak mengakses database lokal; semua data diambil dari Express + MySQL. *(SQLite hanya relevan nanti di perangkat Android jika ingin fitur simpan draf offline).* |
| **PostgreSQL** | **TIDAK DIPAKAI** | Tidak ada migrasi ke PostgreSQL. Seluruh fitur isolasi tenant dan anti-overlap dikerjakan di Express + transaksi MySQL. |

---

## 2. Peta Fungsi Kode Frontend (`frontend/app/dashboard/`)

Agar tidak ada kebingungan fungsi setiap halaman di web:

| Halaman FE | Fungsi Utama | Endpoint Backend yang Dipanggil |
| --- | --- | --- |
| `/dashboard` (`page.tsx`) | Ringkasan KPI kampanye, status unit/posko, & grafik tren | `GET /api/analytics/dashboard`, `/api/admin/units`, `/api/reports`, `/api/data` |
| `/dashboard/platform` | Panel Pemilik SaaS: kelola organisasi/tenant, paket kuota, status aktif/suspend | `GET/POST/PATCH /api/platform/orgs`, `/api/platform/plans`, `/api/platform/audit` |
| `/dashboard/organisasi` | Tata kelola internal organisasi: buat sub-unit/posko, kelola role, & atur multi-role/multi-unit user | `GET/POST/PATCH /api/admin/units`, `/api/admin/roles`, `/api/admin/users` |
| `/dashboard/tim` | Direktori personel, tambah/edit user, buat tugas lapangan, assign personel, & update status tugas | `GET/POST/PATCH /api/admin/users`, `/api/ops/tasks`, `/api/ops/tasks/:id/status` |
| `/dashboard/sumber-daya` | Kelola stok logistik/atribut kampanye, catat distribusi pemakaian, & buat agenda kegiatan | `GET/POST/PATCH /api/ops/resources`, `/api/ops/resources/usages`, `/api/ops/events` |
| `/dashboard/anggaran` | Catat & pantau pos anggaran kampanye (`category=BUDGET`) | `GET/POST/PATCH/DELETE /api/data?category=BUDGET` |
| `/dashboard/database-bank` | Kelola data warga/pemilih/relawan (`category=RESIDENT`, PII otomatis termasking jika `allowPii=false`) | `GET/POST/PATCH/DELETE /api/data?category=RESIDENT` |
| `/dashboard/logistik` | Monitoring sebaran posko/unit, stok logistik, dan agenda lapangan | `GET /api/admin/units`, `/api/ops/resources`, `/api/ops/events` |
| `/dashboard/laporan` | Kirim laporan lapangan (Operator), minta revisi / validasi (Koordinator/Supervisor), ekspor CSV, & audit log | `GET/POST /api/reports`, `PATCH /api/reports/:id/verify`, `PATCH /api/reports/:id/resubmit`, `GET /api/analytics/reports/export` |

---

## 3. Arsitektur Role Kampanye (V2 Aktif → V3 Target `config.js`)

Saat ini sistem berjalan stabil pada **11 Role V2** + **3 Platform Role**. File [config.js](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/rencana_arsitektur_baru/config.js) menyediakan **Role V3 (`DEFAULT_ROLES_V3`)** dengan pemisahan tugas (*Segregation of Duties*) yang lebih ketat untuk kampanye:

1. **Layer Platform SaaS (Global)**: `PLATFORM_OWNER`, `BILLING_ADMIN`, `PLATFORM_SUPPORT` (impersonation ter-audit).
2. **Layer Pusat Kampanye (`ORG`)**: `SUPER_ADMIN`, `ADMINISTRATOR`, `CAMPAIGN_DIRECTOR`, `CAMPAIGN_MANAGER`, `FINANCE_MAKER`, `FINANCE_APPROVER`, `ME_OFFICER`, `MANAJEMEN`.
3. **Layer Wilayah & Posko (`UNIT_TREE`)**: `ADMIN_WILAYAH`, `KOORDINATOR_WILAYAH`, `UNIT_COORDINATOR`, `FIELD_SUPERVISOR` (verifikator laporan), `PIC_LOGISTIK`, `DATA_ENTRY`, `DATA_VERIFIER`.
4. **Layer Lapangan & Eksternal**: `OPERATOR` (`OWN` — petugas lapangan Web/Android), `AUDITOR` (`ORG`, eksternal *read-only*), `DONOR` (`ORG`, eksternal *read-only*).

---

## 4. Peta Jalan Eksekusi Bertahap (MySQL-Only)

1. **Tahap 1 — Hardening Keamanan & Sinkronisasi FE–BE (Aktif Dikerjakan)**:
   - *Single Active Context* di `auth.js` (tidak menggabung izin lintas role secara diam-diam) & perbaikan `activeRoleId` di `auth.controller.js`.
   - `accessControl.js` *fail-closed* untuk unit scope.
   - `analytics.service.js`: filter `totalUsers` per unit dan proteksi *CSV Formula Injection*.
   - Pembersihan sisa SQLite (`better-sqlite3`) di `frontend/package.json` serta sinkronisasi perbaikan `tim`, `sumber-daya`, dan `laporan`.
2. **Tahap 2 — Aktivasi Role Kampanye V3 (`config.js`)**:
   - Terapkan `DEFAULT_ROLES_V3` ke `seed.js` & `platform.service.js`, lalu sesuaikan guard permission di route backend dan menu sidebar frontend.
3. **Tahap 3 — Penambahan Tabel Kampanye Inti (`update_skema.md`)**:
   - Tambahkan bertahap model kampanye yang langsung dipakai di UI Web & Android: `Campaign`, `CampaignRegion`, `CampaignTarget`, `CampaignActivity`, `FieldExecution`, `FieldEvidence`, `IssueIncident`, dan `Approval`.
   - Model lanjutan (`SyncOperation` offline Android, `GeoVersion`, `ConsentRecord`) ditambahkan menyusul setelah alur kampanye inti stabil.
