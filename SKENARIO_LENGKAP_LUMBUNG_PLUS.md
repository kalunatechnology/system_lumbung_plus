# Skenario Lengkap & Pemahaman Fungsi — Sistem Lumbung Plus V2

Dokumen ini disusun agar Anda dapat memahami **apa yang sebenarnya dikelola oleh Lumbung Plus**, **peran nyata setiap role**, serta **alur skenario testing dari awal sampai akhir** (hulu ke hilir).

> **Password default seluruh akun demo**: `Password123!`  
> **Sesi Login (Persistent & Sliding Cookie 30 Hari)**: Baik di Web (`httpOnly` cookie via `/api/auth/refresh`) maupun Android (`POST /api/auth/refresh`), sesi otomatis diperpanjang 30 hari selama user aktif tanpa perlu login ulang, namun tetap langsung terblokir jika user logout, akun nonaktif, atau organisasi `SUSPENDED`.

---

## 1. Apa Sebenarnya yang Dikelola (Di-manage) di Lumbung Plus?

Lumbung Plus adalah platform **manajemen organisasi & operasional lapangan multi-tenant (SaaS)** yang mengelola **5 hal utama**:

1. **Multi-Tenant & Paket SaaS (Level Platform)**
   - Mengelola banyak organisasi yang terpisah 100% datanya (misal `LUMBUNG-DEMO` dan `NUSANTARA-ORG`), paket langganan (`STARTER`, `PRO`, `ENTERPRISE`), kuota (`maxUsers`, `maxUnits`, `maxStorageGb`), status aktif/suspend, serta dukungan teknis (*impersonation* ter-audit).
2. **Struktur Organisasi, Unit-Tree & Hak Akses**
   - Mengelola hierarki unit bertingkat (misal `Unit Pusat` → `Jawa Barat` → `Posko Bandung Raya`), anggota/user, penugasan multi-role/multi-unit, serta izin akses granular (`permissions[]`).
3. **Data Master Sensitif (Terpisah antara Keuangan & Kependudukan)**
   - **Anggaran (`BUDGET`)**: alokasi pagu, realisasi pengeluaran, dan status serapan dana.
   - **Database Bank / Penduduk (`RESIDENT`)**: profil penerima manfaat/warga (NIK, domisili, kebutuhan prioritas) dengan perlindungan privasi **PII Masking**.
4. **Operasional Lapangan, Tugas, Agenda & Logistik**
   - **Agenda (`events`)**: jadwal kegiatan/distribusi beserta PIC.
   - **Tugas (`tasks`)**: pembagian tugas ke operator lapangan dan pembaruan progresnya.
   - **Logistik (`resources` & `resource_usages`)**: stok barang/armada/perangkat dan pencatatan pemakaian yang otomatis memotong stok.
   - **Komunikasi (`communications`)**: pengumuman/instruksi yang ditargetkan ke unit tertentu.
5. **Pelaporan Lapangan (Alur BPMN), Analitik & Audit Trail**
   - Alur pelaporan berjenjang: Operator kirim laporan + foto (`SUBMITTED`) → Koordinator Wilayah verifikasi (`VALIDATED` atau `REVISION`) → Operator perbaiki jika revisi → Manajemen/Auditor memantau KPI, mengekspor CSV, dan memeriksa `audit_logs`.

---

## 2. Fungsi Masing-Masing Role (Bahasa Operasional)

### A. Level Platform (Pengelola Aplikasi SaaS — Lintas Organisasi)
| Role | Email Demo | Apa yang Dikelola & Kegunaannya |
| :--- | :--- | :--- |
| **Platform Owner** | `owner@lumbungplus.id` | Pemilik platform. Bisa mendaftarkan organisasi baru (*onboarding*), mengatur paket/kuota, mensuspend organisasi, melakukan *impersonation*, dan melihat audit global. |
| **Billing Admin** | `billing@lumbungplus.id` | Bagian langganan & kuota. Mengatur paket (`STARTER`/`PRO`/`ENTERPRISE`), kuota user/unit/storage, dan status `ACTIVE`/`SUSPENDED`. **Tidak bisa** *impersonation*. |
| **Platform Support** | `support@lumbungplus.id` | Tim bantuan teknis. Bisa melakukan *impersonation* sementara (dengan alasan wajib & tercatat di audit) untuk membantu troubleshoot kendala user tenant. **Tidak bisa** ubah billing/paket. |

### B. Level Organisasi / Tenant (Contoh: `LUMBUNG-DEMO`)
| Role | Email Demo | Cakupan Data | Apa yang Dikelola & Kegunaannya |
| :--- | :--- | :---: | :--- |
| **Super Admin** | `superadmin@demo.lumbungplus.id` | Seluruh Org | Pengendali penuh 1 organisasi: atur role/izin, struktur unit, user, audit organisasi, dan seluruh modul operasional. |
| **Administrator** | `admin@demo.lumbungplus.id` | Seluruh Org | Admin harian organisasi: kelola unit, user, data anggaran/penduduk, agenda, dan logistik. **Dilarang** mengangkat user menjadi `SUPER_ADMIN` (*anti-privilege escalation*). |
| **Admin Wilayah** | `adminwilayah@demo.lumbungplus.id` | Cabang Wilayah (`UNIT_TREE`) | Admin khusus 1 wilayah (misal Jawa Barat + Bandung). Hanya bisa mengelola sub-unit, user, agenda, dan logistik di wilayahnya sendiri; tidak bisa menyentuh Jawa Tengah. |
| **Bendahara** | `bendahara@demo.lumbungplus.id` | Seluruh Org | Khusus mengelola keuangan (**Rancangan Anggaran / `BUDGET`**). Tidak bisa membuka data kependudukan (`RESIDENT`) maupun laporan lapangan. |
| **PIC Logistik** | `logistik@demo.lumbungplus.id` | Cabang Wilayah (`UNIT_TREE`) | Khusus mengelola stok gudang/armada (`resources`) dan mencatat pemakaian stok (`resource_usages`) di wilayahnya. Tidak bisa melihat anggaran/PII penduduk. |
| **Verifikator Data** | `verifier@demo.lumbungplus.id` | Cabang Wilayah (`UNIT_TREE`) | Khusus mengelola & memvalidasi **Database Bank (`RESIDENT`)**. Boleh melihat PII asli (NIK, No HP) untuk keperluan verifikasi di wilayahnya. |
| **Manajemen** | `manajemen@demo.lumbungplus.id` | Seluruh Org | Pimpinan/pengambil keputusan (*read & export*): memantau Dasbor KPI, membaca anggaran & laporan, mengirim koordinasi, dan mengekspor CSV (tanpa PII mentah). |
| **Koordinator Wilayah** | `koordinator@demo.lumbungplus.id` | Cabang Wilayah (`UNIT_TREE`) | Komandan lapangan wilayah: membagi tugas ke operator, mengirim pengumuman unit, dan **memverifikasi laporan lapangan** (`VALIDATED` / `REVISION`) khusus di wilayahnya. |
| **Operator** | `operator@demo.lumbungplus.id` | Milik Sendiri (`OWN`) | Petugas lapangan: melihat & memperbarui tugas miliknya sendiri, membaca notifikasi unit, mengunggah foto, mengirim laporan lapangan, dan memperbaiki laporan yang diminta revisi. |
| **Auditor Eksternal** | `auditor@demo.lumbungplus.id` | Seluruh Org | Pemeriksa independen (*read-only*): melihat dasbor, anggaran, laporan, dan **Audit Trail** organisasi, dengan seluruh PII otomatis **termasking**. |
| **Donor / Mitra** | `donor@demo.lumbungplus.id` | Seluruh Org | Pemberi dana/mitra (*read-only* minimal): hanya melihat ringkasan Dasbor & Analitik KPI tanpa akses ke data detail, anggaran, audit, maupun PII. |
| **Multi-Role User** | `multirole@demo.lumbungplus.id` | Multi-Unit | Contoh user dengan 2 jabatan (`KOORDINATOR_WILAYAH` + `PIC_LOGISTIK`) di 2 wilayah (`Jabar` + `Jateng`) yang bisa berpindah konteks kerja aktif. |

---

## 3. Skenario Testing Cerita (Hulu ke Hilir)

Ikuti 6 babak berikut secara berurutan di Web (`http://localhost:3000/login`) dan Terminal (`uji_android/`) untuk merasakan keseluruhan alur sistem:

### Babak 1: Pendaftaran & Pengaturan Organisasi (Platform Owner)
1. Login di Web sebagai **`owner@lumbungplus.id`**.
2. Di **`/dashboard/platform`**, lihat daftar organisasi (`LUMBUNG-DEMO` & `NUSANTARA-ORG`), paket aktifnya (`PRO` & `STARTER`), dan batas kuotanya.
3. Coba buat 1 organisasi baru di form **Onboarding Organisasi** → lalu ubah statusnya ke `SUSPENDED` → coba login pakai akun organisasi baru itu (akan ditolak `403 SUSPENDED`) → aktifkan kembali ke `ACTIVE`.

### Babak 2: Pengaturan Struktur Unit & Akses (Super Admin)
1. Login di Web sebagai **`superadmin@demo.lumbungplus.id`** (`LUMBUNG-DEMO`).
2. Buka **`/dashboard/organisasi`**:
   - Lihat **Tab Unit Organisasi** (hierarki `Unit Pusat` → `Jawa Barat` → `Posko Bandung Raya`, dan `Jawa Tengah`).
   - Lihat **Tab Role & Permissions** (11 role V2 dengan `scopeLevel` dan `allowPii`).
   - Lihat **Tab User & Penugasan** untuk mengubah role/unit anggota.

### Babak 3: Persiapan Anggaran, Logistik & Data Warga (Role Spesialis)
1. Login sebagai **`bendahara@demo.lumbungplus.id`** → buka **`/dashboard/anggaran`** → tambah 1 pos anggaran baru (perhatikan menu `Database Bank` tidak tampil).
2. Login sebagai **`logistik@demo.lumbungplus.id`** (atau jalankan `python uji_android/10_pic_logistik_sumber_daya.py`) → catat pemakaian 1 paket logistik → lihat stok berkurang otomatis.
3. Login sebagai **`verifier@demo.lumbungplus.id`** → buka **`/dashboard/database-bank`** → lihat data warga Jawa Barat tampil dengan NIK asli (`allowPii=true`).

### Babak 4: Aksi Lapangan & Komunikasi (Koordinator ↔ Operator)
1. Jalankan `python uji_android/12_komunikasi_dan_notifikasi.py`: Koordinator Wilayah mengirim instruksi ke `Posko Bandung Raya` → Operator langsung menerimanya.
2. Jalankan `python uji_android/01_operator_org1.py`: Operator mengupdate tugas, mengunggah foto, dan mengirim laporan lapangan baru (`SUBMITTED`).

### Babak 5: Verifikasi BPMN, Analitik & Privasi Eksternal
1. Login di Web sebagai **`koordinator@demo.lumbungplus.id`** → buka **`/dashboard/laporan`** → klik **Minta Revisi** atau **Validasi** pada laporan Operator Bandung (perhatikan laporan Jawa Tengah tidak muncul karena isolasi `UNIT_TREE`).
2. Login sebagai **`manajemen@demo.lumbungplus.id`** → buka **`/dashboard/laporan`** → klik **Ekspor CSV** (email PII otomatis disamarkan).
3. Login sebagai **`donor@demo.lumbungplus.id`** → hanya melihat ringkasan KPI di **`/dashboard`**.

### Babak 6: Verifikasi Otomatis Menyeluruh (Terminal)
Jalankan 3 perintah ini untuk memastikan seluruh kontrak, alur Android, dan 60+ kontrol keamanan berstatus **PASS**:
```powershell
cd backend
npm run test:unit
npm run test:contract
npm run test:integration

cd ..\uji_keamanan
python run_all.py

cd ..\uji_android
python android_flow_simulator.py
```
