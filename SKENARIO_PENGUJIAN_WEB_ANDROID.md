# Skenario Pengujian Terpadu: Simulator Android (`uji_android/`) ↔ Web Page (`frontend/`)

Script Python di folder `uji_android/` dan aplikasi Web (`http://localhost:3000`) terhubung ke **Backend Express + MySQL yang sama (`http://127.0.0.1:4000`)**. Setiap aksi dari simulasi Android langsung tersimpan ke MySQL dan bisa langsung Anda lihat hasilnya di Web Page.

> **Password default semua akun demo**: `Password123!`

---

## Persiapan Awal
1. Pastikan **Backend** berjalan di terminal 1:
   ```powershell
   cd backend
   npm run dev
   ```
2. Pastikan **Frontend** berjalan di terminal 2:
   ```powershell
   cd frontend
   npm run dev
   ```
3. Siapkan terminal 3 di folder `uji_android/`:
   ```powershell
   cd uji_android
   ```

---

## Alur 1: Kirim Laporan dari Android → Muncul & Diverifikasi di Web
**Tujuan**: Melihat alur BPMN laporan lapangan secara nyata dari klien Android ke Web Dashboard.

1. **Di Web**: Buka `http://localhost:3000/login`, login sebagai **Koordinator Wilayah** (`koordinator@demo.lumbungplus.id` / `Password123!`), lalu buka **`/dashboard/laporan`**.
2. **Di Terminal (`uji_android/`)**: Jalankan script Operator Android:
   ```powershell
   python 01_operator_org1.py
   ```
3. **Yang harus Anda lihat di Web**:
   - Refresh halaman **`/dashboard/laporan`**.
   - Laporan baru bertuliskan **`[User 01] Laporan lapangan Operator Bandung.`** langsung muncul dengan badge status **`SUBMITTED`**.
   - Klik tombol **Minta Revisi** (masukkan catatan) atau **Validasi** pada laporan tersebut → status berubah di database dan **Dasbor Umum (`/dashboard`)** ikut ter-update.

---

## Alur 2: Uji Pembatasan Organisasi (`LUMBUNG-DEMO` vs `NUSANTARA-ORG`)
**Tujuan**: Membuktikan isolasi data multi-tenant antara Organisasi 1 dan Organisasi 2.

1. **Di Web**: Logout, lalu login sebagai **Super Admin (Org 2)** (`superadmin@nusantara.lumbungplus.id` / `Password123!`). Buka **`/dashboard/laporan`** dan **`/dashboard/sumber-daya`**.
2. **Yang harus Anda lihat di Web**:
   - Laporan dari `01_operator_org1.py` (Organisasi 1) **tidak akan muncul** di Web Organisasi 2.
   - Stok yang tampil hanya milik Organisasi 2 (`Paket Pangan Makassar`).
3. **Di Terminal (`uji_android/`)**: Jalankan:
   ```powershell
   python 03_operator_org2_isolasi.py
   ```
   - Script memastikan Operator Org 2 hanya melihat data `NUSANTARA-ORG` dan mendapat **`HTTP 403`** saat mencoba mengakses media milik organisasi lain.

---

## Alur 3: Uji Pembatasan Role, Unit-Tree & Tampilan Menu di Web
**Tujuan**: Memastikan tampilan menu Web dan hak akses API otomatis menyesuaikan role dan unit-tree masing-masing user.

1. **Di Web (`/login`)**: Login bergantian dengan akun berikut:
   - **`operator@demo.lumbungplus.id`**:
     - Sidebar hanya menampilkan **3 menu** (`Dasbor Umum`, `Database Bank`, `Pusat Laporan & Audit`).
     - Menu `Rancangan Anggaran` dan `Organisasi & Akses` tidak tampil.
   - **`bendahara@demo.lumbungplus.id`**:
     - Sidebar menampilkan `Dasbor Umum` dan `Rancangan Anggaran` (`BUDGET`), sedangkan `Database Bank` (`RESIDENT`) tidak tampil.
   - **`adminwilayah@demo.lumbungplus.id`**:
     - Buka **`/dashboard/organisasi`** → hanya unit `Jawa Barat` dan `Posko Bandung Raya` yang muncul (`Jawa Tengah` tidak terlihat).
2. **Di Terminal (`uji_android/`)**: Jalankan skenario API untuk melihat bukti pembatasan:
   ```powershell
   python 02_koordinator_wilayah_org1.py
   python 04_multirole_context_switch.py
   python 05_admin_wilayah_dan_pii_guard.py
   ```
   - Pastikan seluruh pengecekan menampilkan `[PASS]` (termasuk penolakan `403` untuk *privilege escalation* dan `[TERMASKING]` untuk PII eksternal).

---

## Alur 4: Uji Penyesuaian Organisasi & Impersonation Audit
**Tujuan**: Menguji peran Platform Staff (`PLATFORM_OWNER`, `PLATFORM_SUPPORT`, `BILLING_ADMIN`) dalam mengelola tenant, kuota SaaS, dan audit *impersonation*.

1. **Di Terminal (`uji_android/`)**: Jalankan:
   ```powershell
   python 06_platform_penyesuaian_org.py
   ```
2. **Di Web**: Login sebagai **Platform Owner** (`owner@lumbungplus.id` / `Password123!`):
   - Anda otomatis diarahkan ke **`/dashboard/platform`**.
   - Scroll ke bagian **Aktivitas Platform Terbaru**: Anda akan melihat log **`START_IMPERSONATION`** dan **`END_IMPERSONATION`** yang baru saja dijalankan oleh script Python.
   - Dari halaman ini juga Anda bisa langsung membuat **Organisasi ke-3** atau mengubah status tenant (`ACTIVE` ↔ `SUSPENDED`) dan menguji login akun organisasi yang di-`SUSPENDED` (akan ditolak).
