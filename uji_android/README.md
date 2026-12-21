# Uji Flow Android & Paritas Penuh Web → Android — Sistem Lumbung Plus V2

Folder ini berisi script Python modular (**1 file = 1 skenario user**) yang mengakses endpoint Backend Express V2 menggunakan Python Standard Library (`urllib`), tanpa perlu `pip install`.

## Prasyarat
1. Server Backend Express V2 berjalan di `http://127.0.0.1:4000`.
2. Database sudah di-seed dengan data V2 (`npx prisma db seed` di folder `backend/`).

## Daftar Lengkap File Skenario (Full Role-Parity Web ↔ Android)

| File | Akun yang Diuji | Alur UI/UX & Fokus Pengujian |
| :--- | :--- | :--- |
| `01_operator_org1.py` | `operator@demo.lumbungplus.id` | Scope `OWN`, `RESIDENT` (`200`), `BUDGET`/`ADMIN`/`PLATFORM` (`403`), update tugas, upload foto & kirim laporan (`SUBMITTED`). |
| `02_koordinator_wilayah_org1.py` | `koordinator@demo.lumbungplus.id` | Scope `UNIT_TREE` (`UNIT-JABAR` + `UNIT-BANDUNG`), verifikasi laporan wilayahnya, ditolak di `BUDGET` (`403`). |
| `03_operator_org2_isolasi.py` | `operator@nusantara.lumbungplus.id` | **Isolasi Multi-Tenant**: hanya melihat data `NUSANTARA-ORG`, `presign-download` lintas org ditolak (`403`). |
| `04_multirole_context_switch.py` | `multirole@demo.lumbungplus.id` | **Multi-Role & Multi-Unit**: uji `POST /api/auth/switch-context` berpindah role & unit aktif. |
| `05_admin_wilayah_dan_pii_guard.py` | `adminwilayah@`, `donor@`, `manajemen@` | Batas `ADMIN_WILAYAH` (anti-privilege escalation `403`), batas `DONOR`, dan PII masking ekspor `MANAJEMEN`. |
| `06_platform_penyesuaian_org.py` | `billing@`, `support@`, `owner@lumbungplus.id` | Penyesuaian organisasi/paket SaaS (`plans`, `orgs`), pemisahan Platform Staff, serta *impersonation* + `impersonatorId`. |
| `07_security_qa_check.py` | Verifikasi QA Keamanan | Token kosong/rusak (`401`), validasi Zod (`400`), filter MIME upload (`400`), isolasi lintas org (`403`). |
| `08_bendahara_anggaran.py` | `bendahara@demo.lumbungplus.id` | **Narasi UI/UX Anggaran**: login, baca & tambah pos `BUDGET`, hapus data uji, ditolak di `RESIDENT` (`403`). |
| `09_verifier_database_bank.py` | `verifier@demo.lumbungplus.id` | **Narasi UI/UX Database Bank**: login, baca PII asli (`allowPii=true`), tambah & hapus `RESIDENT`, ditolak di `BUDGET` (`403`). |
| `10_pic_logistik_sumber_daya.py` | `logistik@demo.lumbungplus.id` | **Narasi UI/UX Sumber Daya**: login, lihat stok, catat pemakaian (pengurangan stok transaksional), agenda, ditolak di `BUDGET` (`403`). |
| `11_superadmin_organisasi.py` | `superadmin@demo.lumbungplus.id` | **Narasi UI/UX Organisasi & Akses**: login, kelola Unit-Tree, User, 11 Role, Audit Trail, tetap ditolak di Platform Global (`403`). |
| `12_komunikasi_dan_notifikasi.py` | `koordinator@`, `operator@`, `operator@nusantara` | **Narasi UI/UX Komunikasi**: kirim pengumuman unit, diterima Operator unit tujuan, Operator ditolak kirim (`403`), isolasi antar-organisasi. |
| `13_ganti_password_dan_ekspor_csv.py` | `operator@`, `manajemen@demo.lumbungplus.id` | **Narasi UI/UX Profil & Ekspor**: ganti password (`PATCH /auth/change-password`) dan unduh CSV PII-safe (`format=csv`). |

## Cara Menjalankan (Manual di Terminal)
```powershell
cd uji_android
python 08_bendahara_anggaran.py
python 09_verifier_database_bank.py
python 10_pic_logistik_sumber_daya.py
python 11_superadmin_organisasi.py
python 12_komunikasi_dan_notifikasi.py
python 13_ganti_password_dan_ekspor_csv.py
```
