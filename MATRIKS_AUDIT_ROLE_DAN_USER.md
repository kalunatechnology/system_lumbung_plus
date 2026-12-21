# Matriks Audit Role & User — Sistem Lumbung Plus V2

Dokumen ini adalah **lembar checklist evaluasi** untuk setiap role dan setiap akun demo (`Password123!`). Gunakan checklist `[ ]` di bawah ini saat mencoba login di Web (`http://localhost:3000/login`) maupun Android Simulator (`uji_android/`) untuk memastikan **apakah masih ada masalah atau seluruh mekanisme sudah sesuai**.

---

## 1. Level Platform SaaS (Global — Lintas Organisasi)

### 1.1 `PLATFORM_OWNER` — `owner@lumbungplus.id` (*Platform Owner*)
- **Kegunaan**: Pemilik penuh platform SaaS. Mengelola seluruh organisasi/tenant, paket langganan, status aktif/suspend, impersonation, dan audit global.
- **Checklist Verifikasi**:
  - [ ] Login otomatis diarahkan ke `/dashboard/platform`.
  - [ ] Melihat `LUMBUNG-DEMO` & `NUSANTARA-ORG` beserta paket (`PRO`/`STARTER`) dan kuotanya.
  - [ ] Bisa membuat organisasi baru, mengubah paket, mengubah status ke `SUSPENDED`/`ACTIVE`, dan melihat Audit Global.

### 1.2 `BILLING_ADMIN` — `billing@lumbungplus.id` (*Billing Admin*)
- **Kegunaan**: Mengelola paket langganan (`plans`), kuota (`customMaxUsers`/`customMaxUnits`), dan status `ACTIVE`/`SUSPENDED` tenant.
- **Checklist Verifikasi**:
  - [ ] Bisa membaca & mengubah paket serta status tenant (`/api/platform/plans`, `/orgs`).
  - [ ] **Harus ditolak (`403`)** saat mencoba `POST /api/platform/impersonate`.

### 1.3 `PLATFORM_SUPPORT` — `support@lumbungplus.id` (*Platform Support*)
- **Kegunaan**: Membantu troubleshooting user tenant lewat sesi *impersonation* berjangka waktu dengan alasan wajib.
- **Checklist Verifikasi**:
  - [ ] Bisa memulai & mengakhiri sesi `impersonate` dan tercatat `impersonatorId` di `audit_logs`.
  - [ ] **Harus ditolak (`403`)** saat mencoba mengakses `/api/platform/plans`.

---

## 2. Organisasi 1: `LUMBUNG-DEMO` (*Lumbung Plus Demo Org*)

### 2.1 `SUPER_ADMIN` — `superadmin@demo.lumbungplus.id` (*Rendra Wijaya*)
- **Scope**: `ORG` | **Allow PII**: Ya | **Permissions**: `["*"]`
- **Kegunaan**: Pengendali penuh 1 organisasi.
- **Checklist Verifikasi**:
  - [ ] Melihat seluruh 8 menu tenant (termasuk `Organisasi & Akses`) dan tombol `+ Kirim Laporan`.
  - [ ] Bisa menambah/edit Unit, User (termasuk role `SUPER_ADMIN`), Role custom, Anggaran, Penduduk, dan Ekspor CSV.
  - [ ] **Harus ditolak (`403`)** jika mengakses `/dashboard/platform` atau `/api/platform/orgs`.

### 2.2 `ADMINISTRATOR` — `admin@demo.lumbungplus.id` (*Ayu Lestari*)
- **Scope**: `ORG` | **Allow PII**: Ya
- **Kegunaan**: Admin operasional harian seluruh organisasi (Unit, User, Anggaran, Penduduk, Agenda, Logistik).
- **Checklist Verifikasi**:
  - [ ] Bisa mengelola Unit, User, Anggaran (`BUDGET`), Penduduk (`RESIDENT`), dan Sumber Daya.
  - [ ] **Harus ditolak (`403`)** saat mencoba mengangkat user menjadi `SUPER_ADMIN` (*anti-privilege escalation*) dan tidak melihat opsi `SUPER_ADMIN` di dropdown UI.

### 2.3 `ADMIN_WILAYAH` — `adminwilayah@demo.lumbungplus.id` (*Rizky Maulana*)
- **Scope**: `UNIT_TREE` (`UNIT-JABAR` + `UNIT-BANDUNG`) | **Allow PII**: Ya
- **Kegunaan**: Admin khusus cabang wilayah Jawa Barat dan seluruh posko turunannya.
- **Checklist Verifikasi**:
  - [ ] Di `Manajemen Tim` (`/dashboard/tim`): KPI `Koordinator Wilayah` tampil `2`, `Progres Tugas` terbaca, ada tombol `+ Tambah User` dan dropdown pindah Sub-Unit (hanya unit Jabar/Bandung).
  - [ ] Tombol `+ Kirim Laporan` di kanan atas **tidak tampil**.
  - [ ] **Tidak melihat** unit `UNIT-JATENG` dan **harus ditolak (`403`)** jika membuat root unit tanpa parent atau mengangkat user jadi `SUPER_ADMIN`.

### 2.4 `BENDAHARA` — `bendahara@demo.lumbungplus.id` (*Siti Rahmawati*)
- **Scope**: `ORG` | **Allow PII**: Tidak
- **Kegunaan**: Pengelola keuangan & serapan anggaran organisasi.
- **Checklist Verifikasi**:
  - [ ] Sidebar hanya menampilkan `Dasbor Umum` dan `Rancangan Anggaran`.
  - [ ] Bisa menambah/mengelola pos `BUDGET` di `/dashboard/anggaran`.
  - [ ] **Harus ditolak (`403`)** di `RESIDENT`, `Reports`, dan `Audit Trail`.

### 2.5 `PIC_LOGISTIK` — `logistik@demo.lumbungplus.id` (*Hendra Gunawan*)
- **Scope**: `UNIT_TREE` (`UNIT-JABAR` + `UNIT-BANDUNG`) | **Allow PII**: Tidak
- **Kegunaan**: Pengelola stok logistik, armada, dan pencatatan pemakaian stok di wilayahnya.
- **Checklist Verifikasi**:
  - [ ] Bisa melihat stok wilayah Jabar & mencatat pemakaian (`POST /api/ops/resources/usages`) yang otomatis mengurangi stok.
  - [ ] **Harus ditolak (`403`)** di `BUDGET` dan `RESIDENT`.

### 2.6 `DATA_VERIFIER` — `verifier@demo.lumbungplus.id` (*Dewi Anggraini*)
- **Scope**: `UNIT_TREE` (`UNIT-JABAR` + `UNIT-BANDUNG`) | **Allow PII**: Ya
- **Kegunaan**: Pengelola & verifikator data penduduk (`Database Bank`).
- **Checklist Verifikasi**:
  - [ ] Di `/dashboard/database-bank`: melihat NIK asli (tidak termasking) untuk warga Jawa Barat dan bisa menambah/verifikasi data penduduk.
  - [ ] **Harus ditolak (`403`)** di `BUDGET` dan `Audit Trail`.

### 2.7 `MANAJEMEN` — `manajemen@demo.lumbungplus.id` (*Dimas Putra*)
- **Scope**: `ORG` | **Allow PII**: Tidak
- **Kegunaan**: Pimpinan untuk pemantauan KPI, evaluasi laporan, koordinasi, dan ekspor data.
- **Checklist Verifikasi**:
  - [ ] Bisa melihat Dasbor, Anggaran (baca), Peta & Logistik, Laporan, dan mengunduh **Ekspor CSV**.
  - [ ] Email pada hasil ekspor otomatis **termasking** (`[TERMASKING]` / tanpa email PII mentah) dan **ditolak (`403`)** di `RESIDENT`.

### 2.8 `KOORDINATOR_WILAYAH` — `koordinator@demo.lumbungplus.id` (*Nadia Permata*)
- **Scope**: `UNIT_TREE` (`UNIT-JABAR` + `UNIT-BANDUNG`) | **Allow PII**: Ya
- **Kegunaan**: Komandan lapangan wilayah yang membagi tugas, mengirim pengumuman unit, dan memverifikasi laporan lapangan (`VALIDATED` / `REVISION`).
- **Checklist Verifikasi**:
  - [ ] Di `/dashboard/laporan`: hanya melihat & bisa memverifikasi laporan Jawa Barat + Bandung (`UNIT-JATENG` tidak muncul).
  - [ ] Bisa mengirim pengumuman unit (`POST /api/communications`) dan **ditolak (`403`)** di `BUDGET` & `Audit Trail`.

### 2.9 `OPERATOR` — `operator@demo.lumbungplus.id` (*Fajar Pratama*)
- **Scope**: `OWN` (`UNIT-BANDUNG`) | **Allow PII**: Ya
- **Kegunaan**: Petugas lapangan yang mengerjakan tugas sendiri, membaca notifikasi unit, mengunggah foto, mengirim laporan (`SUBMITTED`), dan memperbaiki revisi.
- **Checklist Verifikasi**:
  - [ ] Sidebar hanya menampilkan 3 menu (`Dasbor Umum`, `Database Bank`, `Pusat Laporan & Audit`) + tombol `+ Kirim Laporan`.
  - [ ] Bisa update tugas milik sendiri, upload foto, kirim laporan, dan menerima pengumuman unit.
  - [ ] **Harus ditolak (`403`)** di `BUDGET`, `Admin`, `Platform`, dan `Ekspor Analitik`.

### 2.10 `AUDITOR` *(Eksternal)* — `auditor@demo.lumbungplus.id` (*Budi Santoso*)
- **Scope**: `ORG` | **Allow PII**: Tidak
- **Kegunaan**: Pemeriksa independen (*read-only*) terhadap anggaran, laporan, dan audit trail organisasi.
- **Checklist Verifikasi**:
  - [ ] Bisa membaca `/api/admin/audit` (`200`), Dasbor, Anggaran, dan Laporan.
  - [ ] **Harus ditolak (`403`)** di `RESIDENT` dan tidak bisa mengubah data apa pun.

### 2.11 `DONOR` *(Eksternal)* — `donor@demo.lumbungplus.id` (*Mitra Nusantara*)
- **Scope**: `ORG` | **Allow PII**: Tidak
- **Kegunaan**: Mitra/donatur yang hanya memantau ringkasan capaian KPI.
- **Checklist Verifikasi**:
  - [ ] Hanya melihat `Dasbor Umum` (`200`).
  - [ ] **Harus ditolak (`403`)** di `BUDGET`, `RESIDENT`, `Reports`, dan `Audit Trail`.

### 2.12 `Multi-Role & Multi-Unit` — `multirole@demo.lumbungplus.id` (*Arif Hidayat*)
- **Role**: `KOORDINATOR_WILAYAH` + `PIC_LOGISTIK` | **Unit**: `UNIT-JABAR` + `UNIT-JATENG`
- **Kegunaan**: Menguji user dengan beberapa jabatan & beberapa wilayah sekaligus.
- **Checklist Verifikasi**:
  - [ ] Bisa berpindah role/unit via `POST /api/auth/switch-context` dan izin otomatis menyempit sesuai role yang dipilih.

---

## 3. Organisasi 2: `NUSANTARA-ORG` (*Relawan Nusantara Sejahtera*)

### 3.1 `SUPER_ADMIN` (Org 2) — `superadmin@nusantara.lumbungplus.id` (*Bima Sakti*)
### 3.2 `OPERATOR` (Org 2) — `operator@nusantara.lumbungplus.id` (*Sari Dewi*)
- **Kegunaan**: Menguji **isolasi multi-tenant 100%** terhadap `LUMBUNG-DEMO`.
- **Checklist Verifikasi**:
  - [ ] Hanya melihat data `NUSANTARA-ORG` (`Paket Pangan Makassar`, `Operasional Wilayah Timur`, laporan Posko Makassar).
  - [ ] Tidak pernah melihat 1 pun data/user/unit/laporan milik `LUMBUNG-DEMO`.
  - [ ] Akses `presign-download` atau verifikasi ID laporan milik `LUMBUNG-DEMO` **harus ditolak (`403`/`404`)**.

---

## Cara Menilai: Apakah Sistem Masih Memiliki Masalah?
Jika seluruh checklist di atas terpenuhi **DAN** ketiga perintah otomatis berikut menghasilkan **0 FAIL**:
```powershell
cd backend && npm run test:unit && npm run test:contract && npm run test:integration
cd ..\uji_keamanan && python run_all.py
cd ..\uji_android && python android_flow_simulator.py
```
maka mekanisme RBAC V2, isolasi multi-tenant, unit-tree, PII masking, cookie session 30 hari, serta paritas Web ↔ Android Anda sudah **stabil dan siap dipakai**.
