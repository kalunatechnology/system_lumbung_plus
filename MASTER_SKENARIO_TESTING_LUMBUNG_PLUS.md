# MASTER SKENARIO TESTING — SISTEM KAMPANYE LUMBUNG PLUS (V3 · MySQL)

> Dokumen ini menggabungkan seluruh panduan testing ke dalam **satu referensi utama** yang sudah sinkron dengan **Arsitektur Kampanye V3 (25 Tabel MySQL, 13 Role Tenant, 3 Role Platform, 10 Halaman Web, dan Aplikasi Android)**.
>
> **Referensi Diagram Visual (SVG)** — buka di browser atau VS Code Preview untuk melihat alur secara visual:
> - [`role_flow_diagram.svg`](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/role_flow_diagram.svg) — Peta kegunaan lengkap 13 Role Tenant + 3 Role Platform & 4 *End-to-End Flow*.
> - [`use_case.svg`](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/use_case.svg) — Use Case Diagram aktor ↔ fitur (Kampanye, Budgeting, Bank Data Warga, Laporan).
> - [`ui_flow.svg`](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/ui_flow.svg) — Peta navigasi seluruh halaman Web Next.js 16 & paritas API Android.
>
> **Prinsip Paritas Web ↔ Android (*Plek Ketiplek*)**: Seluruh alur, role, pembatasan data, dan fitur di **Android 100% identik dengan Web** karena keduanya memanggil endpoint Express + MySQL yang sama (`/api/auth/*`, `/api/campaigns/*`, `/api/ops/*`, `/api/reports/*`, `/api/data/*`, `/api/admin/*`, `/api/analytics/*`). Perbedaannya hanya pada cara kirim token: Web memakai cookie `httpOnly` lewat `/api/backend/...`, sedangkan Android mengirim header `Authorization: Bearer <JWT>` langsung ke backend.

---

## 1. Persiapan & Menjalankan Pengujian 1-Klik

Pastikan MySQL berjalan, lalu jalankan di PowerShell:

```powershell
# Terminal 1 — Sinkronisasi DB & Jalankan Backend (Port 4000)
# CATATAN: TIDAK perlu migrasi schema baru (schema.prisma tidak berubah).
# `db seed` WAJIB dijalankan ulang: otomatis memindahkan user dari role lama
# ke 13 role baru lalu menghapus role lama (aman & idempoten).
cd "d:\projectku\Arsalynt\sistem lumbung plus\backend"
npx prisma generate
npx prisma db push
npx prisma db seed
npm run dev

# Terminal 2 — Jalankan Frontend Web (Port 3000)
cd "d:\projectku\Arsalynt\sistem lumbung plus\frontend"
npm run dev

# Terminal 3 — Jalankan Pengujian Otomatis Menyeluruh (1-Klik)
cd "d:\projectku\Arsalynt\sistem lumbung plus"
python master_test_all.py
```

---

## 2. Daftar Lengkap Akun Demo V3 (Password Semua Akun: `Password123!`)

### A. Layer Platform SaaS (Global — Tanpa `organizationId`)
| Email | Nama | Role Platform | Menu UI Utama | Fungsi & Batasan |
| --- | --- | --- | --- | --- |
| `owner@lumbungplus.id` | Pemilik Platform | `PLATFORM_OWNER` | `/dashboard/platform` | Penuh: onboarding tenant, ubah paket/kuota, suspend/aktifkan tenant, impersonation, audit global |
| `billing@lumbungplus.id` | Admin Billing | `BILLING_ADMIN` | `/dashboard/platform` | Kelola paket SaaS, kuota, & status tenant. **Ditolak (403)** saat mencoba `/impersonate` |
| `support@lumbungplus.id` | Staf Support | `PLATFORM_SUPPORT` | `/dashboard/platform` | Lihat tenant, audit global, & *impersonation* ter-audit. **Ditolak (403)** mengubah paket/kuota |

### B. Layer Tenant Organisasi 1 (`LUMBUNG-DEMO` — 13 Role Inti + 1 Multi-Role)

> **Prinsip**: **Role = tindakan yang boleh dilakukan. Unit penempatan = cakupan data.** Koordinator/Sekretaris/Bendahara hanyalah SATU role; level kewenangannya (Pusat, Level 1, Level 2, dst.) ditentukan dari unit tempat user ditempatkan. Kode `*_WILAYAH` dipertahankan demi kompatibilitas data lama; nama tampilannya netral level.
>
> **Role lama yang sudah digabung**: `ADMINISTRATOR`→`SUPER_ADMIN`; `FINANCE_MAKER`/`BENDAHARA_UNIT`→Bendahara; `SEKRETARIS_UNIT`/`DATA_ENTRY`→Sekretaris; `UNIT_COORDINATOR`/`PIC_LOGISTIK`→Koordinator; `ME_OFFICER`→`MANAJEMEN`; `DATA_VERIFIER`→`FIELD_SUPERVISOR`.

| No | Email | Nama | Role Code | Cakupan (Unit) | `allowPii` | Fungsi Utama & Menu UI |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `superadmin@demo.lumbungplus.id` | Rendra Wijaya | `SUPER_ADMIN` | `ORG` (semua) | `false`* | Pemilik penuh organisasi (`*`), semua menu tenant tampil |
| 2 | `director@demo.lumbungplus.id` | Haryo Wibowo | `CAMPAIGN_DIRECTOR` | `ORG` | `false` | Setujui rencana kampanye & tutup `CLOSED` (`Kampanye`, `Anggaran`, `Laporan`) |
| 3 | `manager@demo.lumbungplus.id` | Nadia Kusuma | `CAMPAIGN_MANAGER` | `ORG` | `false` | Buat kampanye 12 tahap, wilayah, target, aktivitas & ajukan approval |
| 4 | `financeapprover@demo.lumbungplus.id` | Agus Santosa | `FINANCE_APPROVER` | `ORG` | `false` | Setujui/tolak pengajuan anggaran & baca audit |
| 5 | `manajemen@demo.lumbungplus.id` | Dimas Putra | `MANAJEMEN` | `ORG` | `false` | Pantau KPI, evaluasi M&E, baca laporan, ekspor CSV ter-masking |
| 6 | `adminwilayah@demo.lumbungplus.id` | Rizky Maulana | `ADMIN_WILAYAH` | Jabar + turunan | `false` | Kelola sub-unit & user di bawah `UNIT-JABAR` saja. **Ditolak (403)**: buat root unit, angkat role Pusat/`SUPER_ADMIN`, atau tempatkan user di luar wilayah |
| 7 | `koordinator@demo.lumbungplus.id` | Nadia Permata | `KOORDINATOR_WILAYAH` | Jabar + turunan | `false` | Aktivitas, tugas tim, logistik/stok, kendala. **Tidak** memverifikasi laporan (SoD) |
| 8 | `unitcoord@demo.lumbungplus.id` | Bagus Saputra | `KOORDINATOR_WILAYAH` | Bandung saja | `false` | Role **sama** dengan #7, cakupan lebih sempit (posko) |
| 9 | `sekretariswilayah@demo.lumbungplus.id` | Ratna Sari | `SEKRETARIS_WILAYAH` | Jabar + turunan | `true` | Agenda, komunikasi, **input data warga (Maker)** (`Bank Data Warga`). Tidak bisa melihat anggaran |
| 10 | `sekretarisunit@demo.lumbungplus.id` | Lina Marlina | `SEKRETARIS_WILAYAH` | Bandung saja | `true` | Role **sama** dengan #9, cakupan posko |
| 11 | `bendahara@demo.lumbungplus.id` | Siti Rahmawati | `BENDAHARA_WILAYAH` | Pusat (semua) | `false` | Input pos anggaran & ajukan persetujuan. Tidak bisa approve sendiri; tidak bisa akses data warga |
| 12 | `bendaharawilayah@demo.lumbungplus.id` | Bambang Wijaya | `BENDAHARA_WILAYAH` | Jabar + turunan | `false` | Bendahara tingkat Level 1 |
| 13 | `bendaharaunit@demo.lumbungplus.id` | Dodi Kurniawan | `BENDAHARA_WILAYAH` | Bandung saja | `false` | Bendahara tingkat posko |
| 14 | `supervisor@demo.lumbungplus.id` | Dian Pratiwi | `FIELD_SUPERVISOR` | Jabar + turunan | `true` | **Verifikator independen (SoD)**: laporan lapangan (`REVISION`/`VALIDATED`) & verifikasi data warga (Checker) |
| 15 | `operator@demo.lumbungplus.id` | Fajar Pratama | `OPERATOR` | `OWN` (Bandung) | `false` | Petugas lapangan Web/Android: check-in aktivitas `APPROVED`, update tugas sendiri, kirim & revisi laporan, lapor kendala |
| 16 | `auditor@demo.lumbungplus.id` | Budi Santoso | `AUDITOR` | `ORG` (Eksternal) | `false` | Read-only audit log, anggaran, kampanye & laporan |
| 17 | `donor@demo.lumbungplus.id` | Mitra Nusantara | `DONOR` | `ORG` (Eksternal) | `false` | Read-only ringkasan KPI & capaian kampanye |
| 18 | `multirole@demo.lumbungplus.id` | Arif Hidayat | `KOORDINATOR_WILAYAH` + `SEKRETARIS_WILAYAH` | Jabar & Jateng | `false` | Uji **Single Active Context** & **Switch Context** antar role/unit |

### C. Layer Tenant Organisasi 2 (`NUSANTARA-ORG` — Uji Isolasi Multi-Tenant)
| Email | Nama | Role Code | Unit | Tujuan Pengujian |
| --- | --- | --- | --- | --- |
| `superadmin@nusantara.lumbungplus.id` | Andi Makassar | `SUPER_ADMIN` | `UNIT-PUSAT` (Org 2) | Memastikan data Org 1 tidak pernah bocor ke Org 2 (`404`/`0`) |
| `operator@nusantara.lumbungplus.id` | Sari Dewi | `OPERATOR` | `UNIT-SULSEL` (Org 2) | Memastikan `presign-download` file Org 1 ditolak (`403`) |

---

## 3. Skenario Pengujian Manual UI Web (`http://localhost:3000`)

### Skenario U1 — Login, Cookie 30 Hari & Navigasi Role
1. Buka `http://localhost:3000/login`, login sebagai `manager@demo.lumbungplus.id` / `Password123!`.
2. **Ekspektasi**: Redirect ke `/dashboard`, cookie `httpOnly` `lumbung_session` tersimpan (tidak logout saat refresh/tutup tab). Sidebar menampilkan menu sesuai role `CAMPAIGN_MANAGER` (termasuk **Kampanye & Wilayah**, **Manajemen Tim**, **Pusat Laporan & Audit**; tanpa **Panel Platform** & tanpa **Bank Data Warga**).

### Skenario U2 — Kampanye 12 Tahap & Anti-Self-Approval (Maker-Checker)
1. Masih sebagai `manager@demo.lumbungplus.id`, buka **`/dashboard/kampanye`**.
2. Lihat kampanye `KMP-2026-JABAR` beserta progres target, aktivitas `APPROVED`, kendala, dan antrean persetujuan *pending* yang diajukan oleh Manager.
3. **Ekspektasi SoD**: Tombol **Setujui/Tolak** tidak boleh bisa menyetujui pengajuan milik sendiri (`requesterId === myUserId`).
4. Logout → login sebagai `director@demo.lumbungplus.id` (`CAMPAIGN_DIRECTOR`) → buka `/dashboard/kampanye` → klik **Setujui** pada antrean approval → **Ekspektasi**: status berubah menjadi `APPROVED` dan tercatat di audit log.

### Skenario U3 — Operasi Lapangan (Operator Web/Android) ↔ Verifikasi Independen (Field Supervisor)
1. *(Persiapan Pengelola — Opsional)* Jika ingin membuat aktivitas baru terlebih dahulu, login sebagai `koordinator@demo.lumbungplus.id` / `manager@demo.lumbungplus.id` → **`/dashboard/kampanye`** → **`Buka Workspace`** → tab **Aktivitas Lapangan** → klik **`+ Buat Aktivitas`** → ubah statusnya menjadi **`APPROVED (Siap Check-in)`**.
2. Login sebagai `operator@demo.lumbungplus.id` (`OPERATOR` / *Petugas Lapangan*):
   - Buka **`/dashboard/kampanye`** → klik **`Buka Workspace`** pada kampanye aktif → pilih tab **Aktivitas Lapangan**.
   - Pada tabel aktivitas berstatus `APPROVED`, klik **`Check-in`** → isi catatan awal, klik **`Ambil / Pilih Foto`** (pratinjau foto muncul) + **`Ambil GPS`** (opsional) → klik **`Konfirmasi Check-in`**.
   - Setelah selesai bertugas, klik tombol hijau **`Check-out`** pada baris aktivitas → isi ringkasan hasil, lampirkan foto (opsional) → klik **`Check-out & Selesaikan`**.
   - Klik tombol **`Detail (N)`** di baris aktivitas untuk membuka riwayat Check-in/Check-out dan klik **`Lihat Foto`** untuk membuka foto bukti yang tersimpan.
   - *(Di Android)* Alur yang sama memanggil `POST /api/reports/upload` → `POST /api/campaigns/activities/:id/check-in` (dengan `evidences`) → `PATCH /api/campaigns/executions/:id/check-out` (dengan `evidences`).
   - Buka tab **Kendala Lapangan** → klik **`+ Lapor Kendala`** → kirim kendala baru → tampil di daftar.
   - Buka **`/dashboard/laporan`** → pilih **Unit / Sub-Unit Pelapor** (`Posko Bandung Raya`) & **Terkait Kegiatan / Event** → kirim laporan lapangan baru (`SUBMITTED`).
   - Buka **`/dashboard`** (*Dasbor Umum* → panel **Tugas Saya**, atau klik **ikon Lonceng Notifikasi** di kanan atas) → ubah status tugas miliknya sendiri (`TODO` → `IN_PROGRESS` → `DONE`) → sukses. *(Uji Route Guard: jika `OPERATOR` membuka `/dashboard/tim` langsung di URL, wajib tampil **`Akses Ditolak · 403`**).*
2. Logout → login sebagai `supervisor@demo.lumbungplus.id` (`FIELD_SUPERVISOR`):
   - Buka **`/dashboard/laporan`** → klik **Minta Revisi** pada laporan Operator + isi catatan → status berubah menjadi `REVISION`.
3. Login kembali sebagai `operator@demo.lumbungplus.id` → buka `/dashboard/laporan` → klik **Kirim Ulang Revisi** → status kembali `SUBMITTED`.
4. Login sebagai `supervisor@demo.lumbungplus.id` → klik **Validasi** → status menjadi `VALIDATED`.

### Skenario U4 — Manajemen Sub-Unit, Anti-Escalation & Logistik
1. Login sebagai `adminwilayah@demo.lumbungplus.id` (`ADMIN_WILAYAH` Jabar):
   - Buka **`/dashboard/organisasi`** → hanya melihat unit di bawah `UNIT-JABAR` (tanpa `UNIT-JATENG`). Pada tab **Unit Organisasi**, pilih parent & **Tingkat (Level)** (`Level 0..5` atau custom) untuk membuat sub-unit baru.
   - Pada tab **User & Penugasan**, dropdown Role hanya menampilkan role **Wilayah/Unit & Lapangan** (role Pusat seperti `SUPER_ADMIN`, `CAMPAIGN_DIRECTOR`, `AUDITOR` tidak muncul) dan dropdown Unit berformat `Level N · Nama`.
2. Login sebagai `koordinator@demo.lumbungplus.id` (Koordinator Jabar):
   - Buka **`/dashboard/sumber-daya`** → klik **`+ Tambah Aset`** (pilih **Kategori** dari dropdown atau **`+ Tambah Kategori Baru...`**), klik **`Ubah Stok`** (modal UI), klik **`+ Buat Agenda`** untuk unit yang sama, lalu klik **`Catat Distribusi`** (dropdown **Untuk Kegiatan** otomatis memfilter hanya kegiatan se-unit aset; stok berkurang otomatis).

### Skenario U5 — Budgeting Standar (Maker–Checker), Pemisahan Data Warga (PII) & Ekspor Aman
1. **Login sebagai `bendahara@demo.lumbungplus.id` (`BENDAHARA_WILAYAH` — Maker)**:
   - Buka **`/dashboard/anggaran`** → lihat 4 KPI (*Total Pagu*, *Komitmen*, *Realisasi Cair*, *Sisa Tersedia*).
   - Klik **`+ Buat Pos Anggaran`** → isi Nama Pos, Jenis (`OPERATING`/`CAMPAIGN`/`CAPITAL`), Kebijakan Pagu (`HARD_STOP`), Unit, dan Pagu Rencana → klik **`Simpan sebagai Draft`** → pos tampil berstatus `DRAFT`.
   - Klik **`Ajukan`** pada pos `DRAFT` tersebut → status berubah menjadi `PENDING_APPROVAL` *(Anti-Self-Approval: Bendahara tidak bisa menyetujui pengajuannya sendiri)*.
   - Pada salah satu pos berstatus `ACTIVE`, klik **`Kelola`** untuk membuka **Slide-Over Drawer**:
     - **Uji Kontrol Pagu (`HARD_STOP`)**: masukkan nominal Komitmen/Ikat Dana yang melebihi *Sisa Tersedia* → klik **`Ikat Dana`** → muncul toast error melayang di pojok kanan atas (`409 Over-budget ditolak`).
     - **Uji Komitmen & Pencairan (LPJ)**: masukkan nominal di bawah *Sisa Tersedia* → klik **`Ikat Dana`** → saldo *Komitmen* bertambah dan *Sisa Tersedia* berkurang → klik **`Cairkan / LPJ`** (pindah ke *Realisasi*) atau **`Lepas Sisa`** (kembali ke *Sisa Tersedia*).
     - **Uji Adendum / Storno / Transfer**: ajukan **Adendum Pagu** (`INCREASE`/`DECREASE`), catat **Storno/Reversal**, atau buka tab **Antrean Approval & Transfer** untuk mengajukan **Transfer Pagu Antar-Pos** → masuk antrean `PENDING_APPROVAL`.
   - **Uji Pemisahan Modul**: coba akses `/dashboard/database-bank` langsung di URL → wajib ditolak (**`Akses Ditolak · 403`**).
2. **Logout → login sebagai `financeapprover@demo.lumbungplus.id` (`FINANCE_APPROVER` — Checker)**:
   - Buka **`/dashboard/anggaran`** → pilih tab **Antrean Approval & Transfer**.
   - Klik **`Setujui`** (atau **`Tolak`** dengan alasan) pada pengajuan Pos Anggaran / Adendum / Transfer dari Bendahara → pos berubah menjadi `ACTIVE` dan saldo pagu diperbarui.
   - Buka tab **Buku Besar Anggaran** → pastikan seluruh pergerakan (`BASELINE`, `COMMITMENT`, `ACTUAL_RECOGNITION`, `BUDGET_REVISION`, `BUDGET_TRANSFER_OUT/IN`) tercatat kronologis dengan `Δ Pagu`, `Δ Komitmen`, dan `Δ Realisasi`.
3. **Login sebagai `sekretariswilayah@demo.lumbungplus.id` (`SEKRETARIS_WILAYAH` — Maker Data Warga)**:
   - Buka menu **Bank Data Warga** (`/dashboard/database-bank`) → klik **`+ Tambah Warga`**, pilih **Unit / Kawasan Pencatat**, isi NIK/nama/domisili → sukses (`Menunggu Validasi`). Coba buka `/dashboard/anggaran` → wajib ditolak (`403`).
   - Logout → login sebagai `supervisor@demo.lumbungplus.id` (`FIELD_SUPERVISOR` — Checker) → buka **Bank Data Warga** (`/dashboard/database-bank`) → klik **`Verifikasi`** pada baris warga yang diinput Sekretaris (pemisahan Maker–Checker).
4. **Uji Role Sama, Cakupan Unit Berbeda**:
   - Login sebagai `sekretariswilayah@demo.lumbungplus.id` (Jabar) → melihat unit Jabar & turunannya (`Posko Bandung Raya`).
   - Logout → login sebagai `sekretarisunit@demo.lumbungplus.id` (Bandung) → role sama (`SEKRETARIS_WILAYAH`), tetapi hanya melihat data & unit `Posko Bandung Raya` saja.
5. **Login sebagai `manajemen@demo.lumbungplus.id` (`MANAJEMEN` — Ekspor Aman PII)**:
   - Buka **`/dashboard/laporan`** → klik **`Ekspor CSV`** → file CSV terunduh dengan email PII termasking (`[TERMASKING]` / tanpa email) dan aman dari *CSV Formula Injection*.

### Skenario U6 — Panel Platform & Isolasi Multi-Tenant
1. Login sebagai `owner@lumbungplus.id` → otomatis diarahkan ke **`/dashboard/platform`**. Lihat daftar tenant (`LUMBUNG-DEMO` & `NUSANTARA-ORG`), ubah paket SaaS, atau onboarding organisasi baru.
2. Login sebagai `superadmin@nusantara.lumbungplus.id` (Org 2) → seluruh data yang tampil di dashboard, kampanye, tim, dan laporan **hanya milik `NUSANTARA-ORG`** (0 data `LUMBUNG-DEMO`).

---

## 4. Ringkasan Cakupan `master_test_all.py` (Pengujian Otomatis 1-Klik)

Saat Anda menjalankan `python master_test_all.py`, skrip akan memverifikasi **10 blok pengujian** secara berurutan dan mencetak hasil `[PASS]` / `[FAIL]` beserta penjelasan mekanismenya:
1. **Blok 1**: Healthcheck, Helmet Headers, Auth `401`, & Zod Validation `400`.
2. **Blok 2**: Platform SaaS (`PLATFORM_OWNER`, `BILLING_ADMIN`, `PLATFORM_SUPPORT`, Impersonation + Revocation Audit).
3. **Blok 3**: Tata Kelola Unit-Tree & Anti-Privilege Escalation (`ADMIN_WILAYAH`).
4. **Blok 4**: **Kampanye V3 (12 Tahap)**, Wilayah, Target, Aktivitas `APPROVED`, Upload Foto Bukti + Check-in/Check-out (`field_evidences`), Kendala, & **Anti-Self-Approval** (`CAMPAIGN_MANAGER` vs `CAMPAIGN_DIRECTOR`).
5. **Blok 5**: **Budgeting Engine & Segregation of Duties** (`/api/budgets`: `DRAFT` → `submit` → Anti-Self-Approval → `FINANCE_APPROVER` approve → `HARD_STOP` `409` → Ikat Dana → LPJ `RECOGNIZE`), Data Warga (Sekretaris input vs `FIELD_SUPERVISOR` verifikasi), & **PII Masking** (`DONOR` / `AUDITOR` / `MANAJEMEN`).
6. **Blok 6**: **Alur Lapangan Web & Android** (Tugas, Upload Foto + Filter MIME, Laporan `SUBMITTED` → `FIELD_SUPERVISOR` `REVISION` → `resubmit` → `VALIDATED`, Komunikasi, Ekspor CSV).
7. **Blok 7**: **Single Active Context & Switch Context** (`multirole@demo.lumbungplus.id`, Koordinator ↔ Sekretaris).
8. **Blok 8**: **Isolasi Multi-Tenant 100%** (`LUMBUNG-DEMO` vs `NUSANTARA-ORG`, `presign-download` lintas tenant `403`, Path Traversal `403`).
9. **Blok 9**: **Audit IDOR, Unit-Scope & Campaign Guards** (`OPERATOR` tidak melihat stok unit lain & ditolak check-in aktivitas unit lain `403`; `KOORDINATOR_WILAYAH` ditolak mengubah kampanye induk `403`, menambah target lintas wilayah `403`, & broadcast global tanpa `unitId` `403`).
10. **Blok 10**: **13 Role Inti & Cakupan Unit** (tepat 13 role, 9 role lama terhapus; `ADMIN_WILAYAH` ditolak memberi role Pusat `403` & menempatkan user di luar wilayah `403`; **Sekretaris Jabar vs Sekretaris Bandung** — role sama, cakupan data berbeda).
