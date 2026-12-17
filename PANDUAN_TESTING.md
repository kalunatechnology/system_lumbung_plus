# Panduan Pengujian Lengkap — Sistem Lumbung Plus

Dokumen ini berisi daftar seluruh akun uji coba, penjelasan **role dan kegunaannya** (baik di Frontend maupun Backend), serta langkah-langkah pengujian **pemisahan role (RBAC)**, **isolasi multi-tenant (antar-organisasi)**, dan **alur operasional BPMN**.

---

## 1. Persiapan Menjalankan Sistem

### A. Backend (`backend/`)
```powershell
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```
Server Backend berjalan di `http://localhost:4000` (healthcheck: `http://localhost:4000/health`).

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

## 2. Daftar Lengkap Akun Uji Coba

> **Password default seluruh akun demo**: `Password123!`

### A. Level Platform (Global — Lintas Organisasi)
| Nama | Email | Password | Role (`roleCode`) | Scope | Kegunaan Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Platform Owner** | `owner@lumbungplus.id` | `Password123!` | `PLATFORM_OWNER` | Global (`organizationId = null`) | Mengelola seluruh tenant/organisasi, melakukan **onboarding organisasi baru**, mengubah status organisasi (`ACTIVE` / `TRIAL` / `SUSPENDED`), dan memantau audit trail lintas organisasi. |

### B. Organisasi 1: `LUMBUNG-DEMO` (*Lumbung Plus Demo Org*)
| Nama | Email | Password | Role (`roleCode`) | Unit | Kegunaan Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Rendra Wijaya** | `superadmin@demo.lumbungplus.id` | `Password123!` | `SUPER_ADMIN` | Unit Pusat | Pemilik penuh 1 organisasi. Mengelola Role & Permissions custom, Unit Organisasi, User, Audit Trail organisasi, serta seluruh modul operasional & ekspor. |
| **Ayu Lestari** | `admin@demo.lumbungplus.id` | `Password123!` | `ADMINISTRATOR` | Unit Pusat | Mengelola administrasi internal organisasi: Unit Organisasi, User, Data Terstruktur (Anggaran & Database Bank), Agenda Kegiatan, serta Aset & Logistik. Tidak bisa membuat Role baru atau melihat Audit Trail Super Admin. |
| **Dimas Putra** | `manajemen@demo.lumbungplus.id` | `Password123!` | `MANAJEMEN` | Unit Pusat | Fokus pemantauan & evaluasi (*read & export*). Melihat Dasbor Umum, Anggaran, Peta & Logistik, membaca Laporan Lapangan, dan mengekspor laporan CSV (`analytics:export`). |
| **Nadia Permata** | `koordinator@demo.lumbungplus.id` | `Password123!` | `KOORDINATOR` | Jawa Barat | Mengoordinasikan tim lapangan: membagi tugas (`tasks`), mengelola agenda & logistik, serta **memverifikasi Laporan Lapangan** (`VALIDATED` atau `REVISION` sesuai alur BPMN). |
| **Fajar Pratama** | `operator@demo.lumbungplus.id` | `Password123!` | `OPERATOR` | Jawa Barat | Petugas lapangan: hanya melihat & memperbarui status tugas miliknya sendiri, mengakses Database Bank, **mengirim Laporan Lapangan baru**, dan memperbaiki laporan yang berstatus `REVISION`. |

### C. Organisasi 2: `NUSANTARA-ORG` (*Relawan Nusantara Sejahtera*)
| Nama | Email | Password | Role (`roleCode`) | Unit | Kegunaan Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Bima Sakti (Org 2)** | `superadmin@nusantara.lumbungplus.id` | `Password123!` | `SUPER_ADMIN` | Markas Pusat Nusantara | Super Admin untuk Organisasi ke-2. Dipakai untuk membuktikan bahwa data `NUSANTARA-ORG` (anggaran, stok `Paket Pangan Makassar`, laporan, dan user) **terpisah 100%** dari `LUMBUNG-DEMO`. |
| **Sari Dewi (Org 2)** | `operator@nusantara.lumbungplus.id` | `Password123!` | `OPERATOR` | Sulawesi Selatan | Operator lapangan di Organisasi ke-2. Hanya melihat data & laporan miliknya di `NUSANTARA-ORG`. |

---

## 3. Matriks Akses Menu Frontend & Endpoint Backend per Role

| Fitur / Halaman Frontend | Endpoint Backend Terkait | Platform Owner | Super Admin | Administrator | Manajemen | Koordinator | Operator |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Panel Platform** (`/dashboard/platform`) | `/api/platform/orgs`, `/api/platform/audit` | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Dasbor Umum** (`/dashboard`) | `/api/analytics/dashboard` | ↪️ *(ke Platform)* | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Organisasi & Akses** (`/dashboard/organisasi`) | `/api/admin/users`, `/units`, `/roles` | ❌ | ✅ | ✅ *(tanpa buat Role)* | ❌ | ❌ | ❌ |
| **Manajemen Tim** (`/dashboard/tim`) | `/api/admin/users`, `/api/ops/tasks` | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Perencanaan Sumber Daya** (`/dashboard/sumber-daya`) | `/api/ops/resources`, `/usages`, `/events` | ❌ | ✅ | ✅ | ❌ | ✅ | ❌ |
| **Rancangan Anggaran** (`/dashboard/anggaran`) | `/api/data?category=BUDGET` | ❌ | ✅ | ✅ | ✅ *(Read)* | ❌ | ❌ |
| **Database Bank** (`/dashboard/database-bank`) | `/api/data?category=RESIDENT` | ❌ | ✅ | ✅ | ❌ | ✅ | ✅ *(Read)* |
| **Peta & Logistik** (`/dashboard/logistik`) | `/api/admin/units`, `/resources`, `/reports` | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Pusat Laporan & Audit** (`/dashboard/laporan`) | `/api/reports`, `/api/analytics/export` | ❌ | ✅ | ✅ | ✅ *(+Ekspor)* | ✅ *(+Verifikasi)* | ✅ *(Milik sendiri)* |

---

## 4. Skenario Pengujian Lengkap

### Skenario 1: Uji Pemisahan Role (RBAC Frontend & Backend)
1. Buka `http://localhost:3000/login`.
2. Klik tombol **Operator** (`operator@demo.lumbungplus.id`) → klik **Sign In**.
   - **Hasil yang diharapkan**: Sidebar hanya menampilkan **3 menu** (`Dasbor Umum`, `Database Bank`, `Pusat Laporan & Audit`).
   - Coba akses URL `http://localhost:3000/dashboard/organisasi` atau `/dashboard/platform` secara manual di address bar → sistem menampilkan pesan **Akses Dibatasi (RBAC)**.
3. Logout (ikon keluar di kiri bawah sidebar), lalu klik **Super Admin (Org 1)** → **Sign In**.
   - **Hasil yang diharapkan**: Sidebar menampilkan **8 menu** termasuk **Organisasi & Akses**.
4. Masuk ke `/dashboard/organisasi`:
   - Uji tab **User & Penugasan**: ubah role salah satu user (misalnya `Fajar Pratama` diubah dari `Operator` menjadi `Koordinator`), lalu login ulang sebagai user tersebut untuk melihat menu sidebar otomatis bertambah.

---

### Skenario 2: Uji Pemisahan Organisasi (Multi-Tenant Isolation)
1. Login sebagai **Super Admin (Org 1)** (`superadmin@demo.lumbungplus.id`).
   - Perhatikan badge di sidebar: `Lumbung Plus Demo Org` dan kode Org ID-nya.
   - Di `/dashboard/sumber-daya`, stok yang tampil adalah `Paket Logistik Dasar`, `Perangkat Pendataan`, `Armada Operasional`.
   - Di `/dashboard/anggaran`, pos anggaran adalah `Mobilisasi & Transportasi Lapangan`, dll.
2. Logout, lalu login sebagai **Super Admin (Org 2)** (`superadmin@nusantara.lumbungplus.id`).
   - **Hasil yang diharapkan**: Badge berubah menjadi `Relawan Nusantara Sejahtera`.
   - Di `/dashboard/sumber-daya`, yang tampil hanya `Paket Pangan Makassar` (tidak ada data `LUMBUNG-DEMO`).
   - Di `/dashboard/anggaran`, yang tampil hanya `Operasional Wilayah Timur`.
3. Logout, lalu login sebagai **Platform Owner** (`owner@lumbungplus.id`).
   - Otomatis diarahkan ke `/dashboard/platform`.
   - Anda dapat melihat kedua organisasi (`LUMBUNG-DEMO` & `NUSANTARA-ORG`) beserta jumlah unit, user, dan laporannya.
   - Coba buat **Organisasi ke-3** lewat form **Tambah Organisasi (Tenant) Baru**, lalu login menggunakan email Super Admin yang baru Anda buat → dasbornya akan bersih/terisolasi khusus organisasi baru tersebut.
   - Coba ubah status salah satu organisasi menjadi `SUSPENDED`, lalu coba login dengan akun organisasi tersebut → sistem akan menolak login (`403`).

---

### Skenario 3: Uji Alur Laporan Lapangan (BPMN) & Ekspor CSV
1. Login sebagai **Operator** (`operator@demo.lumbungplus.id`).
2. Buka `/dashboard/laporan`, isi ringkasan laporan baru, lalu klik **Kirim Laporan**.
   - **Hasil yang diharapkan**: Laporan muncul dengan badge status `SUBMITTED`.
3. Logout, lalu login sebagai **Koordinator** (`koordinator@demo.lumbungplus.id`).
4. Buka `/dashboard/laporan`:
   - Pada laporan `SUBMITTED`, klik **Minta Revisi** dan masukkan catatan revisi → status berubah menjadi `REVISION`.
   - Pada laporan lainnya, klik **Validasi** → status berubah menjadi `VALIDATED`.
5. Login sebagai **Manajemen** (`manajemen@demo.lumbungplus.id`) atau **Super Admin**, buka `/dashboard/laporan`, lalu klik **Ekspor CSV** → browser mengunduh file `laporan-evaluasi.csv` berisi data riil dari MySQL.

---

### Skenario 4: Uji Tambah Data Operasional (MySQL Persistence)
1. Login sebagai **Super Admin (Org 1)** atau **Administrator**.
2. Buka `/dashboard/anggaran` → klik **Catat Pengeluaran** → isi pos anggaran baru dan simpan → refresh halaman (data tetap tersimpan di MySQL pada tabel `data_records` kategori `BUDGET`).
3. Buka `/dashboard/database-bank` → klik **Tambah Penduduk** → isi data penduduk baru dan simpan → refresh halaman (data tersimpan di tabel `data_records` kategori `RESIDENT`).
