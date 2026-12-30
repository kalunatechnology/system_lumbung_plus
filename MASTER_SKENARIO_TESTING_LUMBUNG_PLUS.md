# MASTER SKENARIO & PANDUAN USER — SISTEM LUMBUNG PLUS (V3 · MySQL)

> **Satu dokumen utama** untuk memahami siapa melakukan apa di website & Android, bagaimana struktur **Organisasi → Wilayah → Unit/Posko** bekerja, serta cara menguji seluruh alurnya (manual UI maupun otomatis 1-klik).
>
> **Referensi Diagram Visual (SVG)** — buka di browser atau VS Code Preview untuk melihat alurnya secara visual:
> - [`role_flow_diagram.svg`](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/role_flow_diagram.svg) — Peta kegunaan 13 Role Tenant + 3 Role Platform & 4 alur kerja utama.
> - [`use_case.svg`](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/use_case.svg) — Peta relasi aktor dan fitur sistem.
> - [`ui_flow.svg`](file:///d:/projectku/Arsalynt/sistem%20lumbung%20plus/ui_flow.svg) — Peta halaman Web Next.js 16 & paritas API Android.

---

## 1. Memahami Struktur & Alur Kerja Website (Tanpa Perlu Membaca Use Case)

### A. Pohon Organisasi, Wilayah & Unit (`Level 0 → Level 1 → Level 2+`)
Website ini memisahkan dua hal secara tegas: **Role** menentukan *tombol/aksi apa yang boleh diklik*, sedangkan **Unit Penempatan** menentukan *data kawasan mana yang boleh dilihat*.

```text
Organisasi: Lumbung Plus Demo Org (LUMBUNG-DEMO)
│
├── Level 0 · Unit Pusat (UNIT-PUSAT)
│     Melihat & mengelola seluruh organisasi (semua wilayah & posko)
│
├── Level 1 · Jawa Barat (UNIT-JABAR)
│   │  Melihat Jawa Barat + seluruh posko di bawahnya (TIDAK melihat Jawa Tengah)
│   │
│   └── Level 2 · Posko Bandung Raya (UNIT-BANDUNG)
│         Hanya melihat data Posko Bandung Raya sendiri (TIDAK melihat Jawa Barat / Posko lain)
│
└── Level 1 · Jawa Tengah (UNIT-JATENG)
      Terisolasi penuh dari tim Jawa Barat
```

### B. Alur Kerja Nyata dari Atas ke Bawah (Urutan Hari Pertama Pakai Website)
1. **Tahap 0 — Platform Membuka Organisasi**: Tim Platform (`owner@`) mendaftarkan organisasi baru dan menetapkan paket kuota di `/dashboard/platform`.
2. **Tahap 1 — Pusat Menyiapkan Wilayah & Rencana**:
   - **Super Admin** (`superadmin@`) membuat struktur wilayah `Level 1` (*Jawa Barat*, *Jawa Tengah*) dan menunjuk **Admin Wilayah** (`adminwilayah@`) di `/dashboard/organisasi`.
   - **Campaign Manager** (`manager@`) membuat kampanye, target, dan jadwal aktivitas di `/dashboard/kampanye`, lalu **Campaign Director** (`director@`) menyetujuinya (pembuat ≠ penyetuju).
   - **Bendahara Pusat** (`bendahara@`) menyusun pos pagu anggaran (`DRAFT → Ajukan`), lalu **Finance Approver** (`financeapprover@`) menyetujuinya di `/dashboard/anggaran`.
3. **Tahap 2 — Wilayah Membentuk Sub-Unit & Tim Kawasannya**:
   - **Admin Wilayah** (`adminwilayah@`) membuat posko/sub-unit `Level 2` di bawah wilayahnya dan merekrut user tim kawasannya (sistem memblokir Admin Wilayah membuat root unit atau mengangkat role Pusat).
4. **Tahap 3 — Operasional Wilayah & Posko Berjalan**:
   - **Koordinator** (`koordinator@` / `unitcoord@`) mengatur aktivitas lapangan menjadi `APPROVED`, membagi tugas tim (`/dashboard/tim`), serta mengelola stok aset & distribusi se-unit (`/dashboard/sumber-daya`).
   - **Sekretaris** (`sekretariswilayah@` / `sekretarisunit@`) mencatat **Bank Data Warga** (`/dashboard/database-bank`), mengatur agenda, dan mengirim komunikasi unit.
   - **Bendahara Wilayah/Unit** (`bendaharawilayah@` / `bendaharaunit@`) mengikat dana komitmen, mencairkan LPJ, atau mengajukan adendum/transfer anggaran sesuai pagu unitnya.
5. **Tahap 4 — Eksekusi Lapangan & Verifikasi Independen**:
   - **Operator / Petugas Lapangan** (`operator@`, lewat Web atau Android) melakukan **Check-in / Check-out + foto GPS** pada aktivitas `APPROVED` (`/dashboard/kampanye`), memperbarui progres **Tugas Saya** (`/dashboard`), melapor kendala, dan mengirim laporan lapangan (`/dashboard/laporan`).
   - **Field Supervisor** (`supervisor@`) bertindak sebagai pemeriksa independen: memvalidasi atau meminta revisi laporan Operator, serta memverifikasi data warga yang diinput Sekretaris.
6. **Tahap 5 — Pemantauan & Audit**:
   - **Manajemen (M&E)** (`manajemen@`), **Auditor** (`auditor@`), dan **Donor** (`donor@`) memantau KPI, Buku Besar Anggaran, dan mengekspor CSV aman dengan data sensitif warga otomatis disamarkan (`[TERMASKING]`).

> **Prinsip Web ↔ Android (*Plek Ketiplek*)**: Seluruh alur, role, dan pembatasan unit di **Android 100% sama dengan Web** karena memanggil endpoint Express + MySQL yang sama. Web memakai cookie `httpOnly` (`/api/backend/...`), sedangkan Android mengirim `Authorization: Bearer <JWT>`.

---

## 2. Daftar Lengkap User Berdasarkan Tingkatan (Password Semua Akun: `Password123!`)

### Tingkat 0 — Pengelola Platform SaaS (Di Luar Organisasi / Lintas Tenant)
| Email Login | Nama | Role | Halaman Utama | Apa yang Dilakukan di Website | Batasan |
| --- | --- | --- | --- | --- | --- |
| `owner@lumbungplus.id` | Platform Owner | `PLATFORM_OWNER` | `/dashboard/platform` | Onboarding organisasi baru, ubah paket/kuota, suspend/aktifkan tenant, *impersonation* ter-audit, audit global | Tidak masuk operasional internal kampanye tanpa *impersonation* |
| `billing@lumbungplus.id` | Billing Admin | `BILLING_ADMIN` | `/dashboard/platform` | Mengatur paket langganan (`STARTER`/`PRO`/`ENTERPRISE`), kuota user/unit, dan status aktif tenant | **Ditolak (403)** melakukan *impersonation* akun user |
| `support@lumbungplus.id` | Platform Support | `PLATFORM_SUPPORT` | `/dashboard/platform` | Memantau status tenant, membaca audit global, & *impersonation* bantuan berjangka waktu | **Ditolak (403)** mengubah paket atau kuota langganan |

### Tingkat 1 — Pimpinan & Pengelola Pusat Organisasi (`Level 0 · Unit Pusat`)
*Seluruh akun di tingkat ini melihat data seluruh organisasi (`LUMBUNG-DEMO`: Pusat + Jabar + Jateng + semua Posko).*

| Email Login | Nama | Role | Menu yang Muncul di Sidebar | Apa yang Dilakukan di Website | Batasan |
| --- | --- | --- | --- | --- | --- |
| `superadmin@demo.lumbungplus.id` | Rendra Wijaya | `SUPER_ADMIN` | Semua menu tenant (9 menu) | Mengatur struktur `Level 0/1/2+`, membuat/mengubah custom role & permission, menunjuk Admin Wilayah, memantau seluruh modul | Akses penuh (`*`) dalam organisasi sendiri (tidak melihat Org 2) |
| `manager@demo.lumbungplus.id` | Nadia Kusuma | `CAMPAIGN_MANAGER` | Dasbor, Kampanye, Tim, Laporan | Membuat kampanye 12 tahap, wilayah kampanye, target, aktivitas, menindaklanjuti kendala, dan mengajukan persetujuan rencana | **Maker**: tidak bisa menyetujui pengajuannya sendiri (`403`) |
| `director@demo.lumbungplus.id` | Haryo Wibowo | `CAMPAIGN_DIRECTOR` | Dasbor, Kampanye, Anggaran, Laporan | Menyetujui/menolak pengajuan rencana kampanye & realokasi dari Manager, serta menutup kampanye (`CLOSED`) | **Checker**: hanya menyetujui/menolak, bukan membuat kampanye baru |
| `financeapprover@demo.lumbungplus.id` | Agus Santosa | `FINANCE_APPROVER` | Dasbor, Kampanye, Anggaran | Menyetujui/menolak pos anggaran `DRAFT→ACTIVE`, adendum pagu, transfer antar-pos, dan eskalasi over-budget di tab **Antrean Approval** | **Checker Keuangan**: tidak bisa menyetujui pengajuan buatan sendiri; **ditolak (403)** akses Data Warga |
| `bendahara@demo.lumbungplus.id` | Siti Rahmawati | `BENDAHARA_WILAYAH` *(di Unit Pusat)* | Dasbor, Rancangan Anggaran | Menyusun pos anggaran `DRAFT`, mengajukan approval, mengikat dana komitmen, mencairkan LPJ, storno/reversal, adendum, & transfer | **Maker Keuangan**: tidak bisa approve sendiri (`403`); **ditolak (403)** akses Bank Data Warga |
| `manajemen@demo.lumbungplus.id` | Dimas Putra | `MANAJEMEN` | Dasbor, Kampanye, Anggaran, Laporan | Memantau KPI eksekutif & capaian target M&E, membaca laporan, mengirim komunikasi pusat, & **Ekspor CSV** ter-masking | `allowPii=false`: email/PII warga otomatis disamarkan (`[TERMASKING]`) |

### Tingkat 2 — Pengelola Kawasan / Wilayah (`Level 1 · Jawa Barat`)
*Seluruh akun di tingkat ini otomatis melihat `Jawa Barat` + semua posko di bawahnya (`Posko Bandung Raya`, dll.), dan **terisolasi penuh** dari `Jawa Tengah` maupun `Unit Pusat`.*

| Email Login | Nama | Role | Menu yang Muncul di Sidebar | Apa yang Dilakukan di Website | Batasan |
| --- | --- | --- | --- | --- | --- |
| `adminwilayah@demo.lumbungplus.id` | Rizky Maulana | `ADMIN_WILAYAH` | Dasbor, Organisasi & Akses, Manajemen Tim | Membuat sub-unit (`Level 2, 3, ...`) di bawah `Jawa Barat` dan membuat/mengatur user untuk tim kawasannya | **Ditolak (403)**: membuat unit Root (`Level 0`), memberi role tingkat Pusat (`SUPER_ADMIN`, `DIRECTOR`, dll.), atau menempatkan user ke `Jawa Tengah` |
| `koordinator@demo.lumbungplus.id` | Nadia Permata | `KOORDINATOR_WILAYAH` | Dasbor, Kampanye, Tim, Sumber Daya, Peta & Logistik, Laporan | Mengubah status aktivitas menjadi `APPROVED`, membagi tugas tim, menambah aset/agenda & mencatat distribusi logistik se-unit, menangani kendala, komunikasi wilayah | Tidak bisa mengubah kampanye induk Pusat (`403`) dan **tidak** memverifikasi laporan (SoD) |
| `sekretariswilayah@demo.lumbungplus.id` | Ratna Sari | `SEKRETARIS_WILAYAH` | Dasbor, Tim, Sumber Daya, Bank Data Warga, Laporan | Menginput data warga/pemilih (`Bank Data Warga`, status awal *Menunggu Validasi*), membuat agenda kegiatan, mengirim komunikasi wilayah | `allowPii=true` (Maker Data Warga); **ditolak (403)** mengakses Rancangan Anggaran |
| `bendaharawilayah@demo.lumbungplus.id` | Bambang Wijaya | `BENDAHARA_WILAYAH` | Dasbor, Rancangan Anggaran | Mengelola pos anggaran, komitmen dana, LPJ, adendum, & transfer khusus untuk cakupan wilayah `Jawa Barat` & turunannya | Sama seperti Bendahara Pusat, namun datanya terfilter hanya wilayah Jabar |
| `supervisor@demo.lumbungplus.id` | Dian Pratiwi | `FIELD_SUPERVISOR` | Dasbor, Kampanye, Bank Data Warga, Laporan | **Verifikator Independen (Checker)**: meninjau bukti laporan Operator (`Minta Revisi` / `Validasi`) dan memverifikasi data warga di `Bank Data Warga` | Tidak bisa input data warga baru atau mengubah anggaran (`403`) |
| `multirole@demo.lumbungplus.id` | Arif Hidayat | `KOORDINATOR_WILAYAH` + `SEKRETARIS_WILAYAH` | Menyesuaikan Role Aktif | Uji **Single Active Context** & **Switch Context** antar-role (`Koordinator` ↔ `Sekretaris`) dan antar-wilayah (`Jabar` ↔ `Jateng`) | Hak akses selalu mengikuti 1 role yang sedang aktif saja |

### Tingkat 3 — Pengelola & Petugas Posko / Sub-Unit (`Level 2 · Posko Bandung Raya`)
*Menunjukkan aturan **Role Sama, Cakupan Data Berbeda**: meski beberapa role di sini sama dengan Tingkat 2, datanya terkunci hanya pada `Posko Bandung Raya` saja.*

| Email Login | Nama | Role | Cakupan Data | Apa yang Dilakukan di Website & Android | Batasan |
| --- | --- | --- | --- | --- | --- |
| `unitcoord@demo.lumbungplus.id` | Bagus Saputra | `KOORDINATOR_WILAYAH` | `Posko Bandung Raya` saja | Role sama dengan Koordinator Wilayah, namun hanya mengelola aktivitas, tugas, & logistik tingkat posko Bandung | Tidak melihat data induk `Jawa Barat` maupun posko lain |
| `sekretarisunit@demo.lumbungplus.id` | Lina Marlina | `SEKRETARIS_WILAYAH` | `Posko Bandung Raya` saja | Role sama dengan Sekretaris Wilayah, namun hanya melihat tim (4 anggota) dan data warga milik posko Bandung | Terisolasi dari unit lain di Jabar |
| `bendaharaunit@demo.lumbungplus.id` | Dodi Kurniawan | `BENDAHARA_WILAYAH` | `Posko Bandung Raya` saja | Mengelola pos anggaran operasional tingkat posko Bandung | Tidak melihat pos anggaran Pusat atau posko lain |
| `operator@demo.lumbungplus.id` | Fajar Pratama | `OPERATOR` | `OWN` (tugas & laporan sendiri di Bandung) | **Pengguna utama Web & Android lapangan**: Check-in/Check-out aktivitas `APPROVED` + foto & GPS, update progres **Tugas Saya**, kirim & revisi laporan lapangan, lapor kendala | **Ditolak (403)** membuka `/dashboard/tim`, `/dashboard/organisasi`, `/dashboard/anggaran`, atau `/dashboard/database-bank` |

### Tingkat 4 — Pengawas & Mitra Eksternal (`Read-Only · Seluruh Organisasi`)
| Email Login | Nama | Role | Menu yang Muncul di Sidebar | Apa yang Dilakukan di Website | Batasan |
| --- | --- | --- | --- | --- | --- |
| `auditor@demo.lumbungplus.id` | Budi Santoso | `AUDITOR` | Dasbor, Kampanye, Anggaran, Laporan | Membaca audit trail, Buku Besar Anggaran, realisasi kampanye, & laporan terverifikasi | **Read-only**: tidak ada tombol tambah/ubah/setujui; PII termasking |
| `donor@demo.lumbungplus.id` | Mitra Nusantara | `DONOR` | Dasbor, Kampanye | Melihat ringkasan KPI capaian & progres target kampanye | **Read-only** & paling terbatas: **ditolak (403)** akses Audit Trail & Data Warga |

### Tenant Pembanding — Organisasi 2 (`NUSANTARA-ORG`)
*Digunakan untuk membuktikan isolasi multi-tenant 100% antar-organisasi berbeda.*

| Email Login | Nama | Role | Unit | Tujuan Pengujian |
| --- | --- | --- | --- | --- |
| `superadmin@nusantara.lumbungplus.id` | Andi Makassar | `SUPER_ADMIN` | `NUS-PUSAT` (Org 2) | Memastikan seluruh data `LUMBUNG-DEMO` tidak pernah muncul di `NUSANTARA-ORG` (`0` data / `404`) |
| `operator@nusantara.lumbungplus.id` | Sari Dewi | `OPERATOR` | `NUS-SULSEL` (Org 2) | Memastikan akses download foto bukti milik Org 1 oleh Org 2 ditolak (`403`) |

---

## 3. Persiapan & Menjalankan Pengujian Otomatis 1-Klik

Pastikan MySQL berjalan, lalu jalankan di PowerShell:

```powershell
# Terminal 1 — Sinkronisasi DB & Jalankan Backend (Port 4000)
# CATATAN: TIDAK perlu migrasi schema baru (schema.prisma tidak berubah).
# `db seed` memindahkan role lama ke 13 role inti secara idempoten.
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

## 4. Skenario Pengujian Manual UI Web (`http://localhost:3000`)

### Skenario U1 — Login, Cookie 30 Hari & Navigasi Role
1. Buka `http://localhost:3000/login`, login sebagai `manager@demo.lumbungplus.id` / `Password123!`.
2. **Ekspektasi**: Redirect ke `/dashboard`, cookie `httpOnly` `lumbung_session` tersimpan (tidak logout saat refresh/tutup tab). Sidebar menampilkan menu sesuai role `CAMPAIGN_MANAGER` (termasuk **Kampanye & Wilayah**, **Manajemen Tim**, **Pusat Laporan & Audit**; tanpa **Panel Platform** & tanpa **Bank Data Warga**).

### Skenario U2 — Kampanye 12 Tahap & Anti-Self-Approval (Maker-Checker)
1. Masih sebagai `manager@demo.lumbungplus.id`, buka **`/dashboard/kampanye`**.
2. Lihat kampanye `KMP-2026-JABAR` beserta progres target, aktivitas `APPROVED`, kendala, dan antrean persetujuan *pending* yang diajukan oleh Manager.
3. **Ekspektasi SoD**: Tombol **Setujui/Tolak** tidak boleh bisa menyetujui pengajuan milik sendiri (`requesterId === myUserId`).
4. Logout → login sebagai `director@demo.lumbungplus.id` (`CAMPAIGN_DIRECTOR`) → buka `/dashboard/kampanye` → klik **Setujui** pada antrean approval → **Ekspektasi**: status berubah menjadi `APPROVED` dan tercatat di audit log.

### Skenario U3 — Operasi Lapangan (Operator Web/Android) ↔ Verifikasi Independen (Field Supervisor)
1. *(Persiapan Pengelola — Opsional)* Login sebagai `koordinator@demo.lumbungplus.id` / `manager@demo.lumbungplus.id` → **`/dashboard/kampanye`** → **`Buka Workspace`** → tab **Aktivitas Lapangan** → klik **`+ Buat Aktivitas`** → ubah statusnya menjadi **`APPROVED (Siap Check-in)`**.
2. Login sebagai `operator@demo.lumbungplus.id` (`OPERATOR` / *Petugas Lapangan*):
   - Buka **`/dashboard/kampanye`** → klik **`Buka Workspace`** pada kampanye aktif → pilih tab **Aktivitas Lapangan**.
   - Pada tabel aktivitas berstatus `APPROVED`, klik **`Check-in`** → isi catatan awal, klik **`Ambil / Pilih Foto`** (pratinjau foto muncul) + **`Ambil GPS`** (opsional) → klik **`Konfirmasi Check-in`**.
   - Setelah selesai bertugas, klik tombol hijau **`Check-out`** pada baris aktivitas → isi ringkasan hasil, lampirkan foto (opsional) → klik **`Check-out & Selesaikan`**.
   - Klik tombol **`Detail (N)`** untuk membuka riwayat Check-in/Check-out dan klik **`Lihat Foto`** untuk membuka foto bukti yang tersimpan.
   - *(Di Android)* Alur yang sama memanggil `POST /api/reports/upload` → `POST /api/campaigns/activities/:id/check-in` (dengan `evidences`) → `PATCH /api/campaigns/executions/:id/check-out` (dengan `evidences`).
   - Buka tab **Kendala Lapangan** → klik **`+ Lapor Kendala`** → kirim kendala baru → tampil di daftar.
   - Buka **`/dashboard/laporan`** → pilih **Unit / Sub-Unit Pelapor** (`Posko Bandung Raya`) & **Terkait Kegiatan / Event** → kirim laporan lapangan baru (`SUBMITTED`).
   - Buka **`/dashboard`** (*Dasbor Umum* → panel **Tugas Saya**, atau klik **ikon Lonceng Notifikasi** di kanan atas) → ubah status tugas miliknya sendiri (`TODO` → `IN_PROGRESS` → `DONE`) → sukses. *(Uji Route Guard: jika `OPERATOR` membuka `/dashboard/tim` langsung di URL, wajib tampil **`Akses Ditolak · 403`**).*
3. Logout → login sebagai `supervisor@demo.lumbungplus.id` (`FIELD_SUPERVISOR`):
   - Buka **`/dashboard/laporan`** → klik **Minta Revisi** pada laporan Operator + isi catatan → status berubah menjadi `REVISION`.
4. Login kembali sebagai `operator@demo.lumbungplus.id` → buka `/dashboard/laporan` → klik **Edit & Kirim Ulang** → status kembali `SUBMITTED`.
5. Login sebagai `supervisor@demo.lumbungplus.id` → klik **Validasi** → status menjadi `VALIDATED`.

### Skenario U4 — Manajemen Sub-Unit (Level 0..5), Anti-Escalation & Logistik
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
   - Login sebagai `sekretariswilayah@demo.lumbungplus.id` (Jabar) → melihat **13 anggota** di `/dashboard/tim` dan seluruh unit Jabar & turunannya (`Posko Bandung Raya`).
   - Logout → login sebagai `sekretarisunit@demo.lumbungplus.id` (Bandung) → role sama (`SEKRETARIS_WILAYAH`), tetapi hanya melihat **4 anggota** & data unit `Posko Bandung Raya` saja.
5. **Login sebagai `manajemen@demo.lumbungplus.id` (`MANAJEMEN` — Ekspor Aman PII)**:
   - Buka **`/dashboard/laporan`** → klik **`Ekspor CSV`** → file CSV terunduh dengan email PII termasking (`[TERMASKING]` / tanpa email) dan aman dari *CSV Formula Injection*.

### Skenario U6 — Panel Platform & Isolasi Multi-Tenant
1. Login sebagai `owner@lumbungplus.id` → otomatis diarahkan ke **`/dashboard/platform`**. Lihat daftar tenant (`LUMBUNG-DEMO` & `NUSANTARA-ORG`), ubah paket SaaS, atau onboarding organisasi baru.
2. Login sebagai `superadmin@nusantara.lumbungplus.id` (Org 2) → seluruh data yang tampil di dashboard, kampanye, tim, dan laporan **hanya milik `NUSANTARA-ORG`** (0 data `LUMBUNG-DEMO`).

---

## 5. Ringkasan Cakupan `master_test_all.py` (Pengujian Otomatis 1-Klik)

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
