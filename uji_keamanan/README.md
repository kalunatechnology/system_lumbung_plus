# Uji Keamanan Backend — Sistem Lumbung Plus V2

Folder ini berisi kumpulan script Python (Standard Library, tanpa `pip install`) untuk memverifikasi kontrol keamanan seluruh endpoint Backend Express V2 secara terstruktur. Jika ada pengecekan yang `[FAIL]`, script otomatis menampilkan **saran perbaikan** yang perlu disesuaikan.

## Daftar Modul Uji
1. `test_01_auth_and_headers.py` — Security headers (`Helmet`), akses tanpa token (`401`), token rusak (`401`), dan validasi input (`Zod` `400`).
2. `test_02_tenant_isolation.py` — Isolasi antar-organisasi (`LUMBUNG-DEMO` vs `NUSANTARA-ORG`), blokir verifikasi lintas org, dan blokir `presign-download` lintas org (`403`).
3. `test_03_rbac_and_escalation.py` — Pemisahan modul sensitif (`BUDGET` vs `RESIDENT`), isolasi `UNIT_TREE`, dan proteksi *Anti-Privilege Escalation* (`403`).
4. `test_04_pii_and_upload.py` — Masking PII pada ekspor (`allowPii=false`) dan filter MIME type upload (`text/html`, `application/javascript` ditolak `400`; `image/png` diterima `201`).
5. `test_05_platform_and_audit.py` — Pemisahan role Platform Staff (`PLATFORM_OWNER`, `PLATFORM_SUPPORT`, `BILLING_ADMIN`) dan akses audit global.
6. `test_06_edge_cases.py` — Uji *Header Forgery* (`X-Active-Role-Id` `403`), *Path Traversal* (`../` `403`), *Revokasi Sesi Impersonation* (`401`), dan *Mass Assignment* `organizationId`.
7. `test_07_input_fuzz_and_validation.py` — Uji header `RateLimit`, endpoint 404, malformed UUID (tanpa 500), enum ilegal, nilai stok/pemakaian negatif & nol, serta panjang string minimal.
8. `test_08_full_role_matrix_audit.py` — Audit matriks batas akses lintas 8+ role V2 (`Bendahara`, `PIC Logistik`, `Verifier`, `Manajemen`, `Auditor`, `Donor`, `Operator`, `Koordinator`).
9. `run_all.py` — Menjalankan seluruh 8 modul (50+ kasus uji) sekaligus dan mencetak rekap total `PASS / FAIL`.

## Cara Menjalankan (Manual di Terminal)
Pastikan Backend Express sudah berjalan (`npm run dev` di folder `backend/`), lalu jalankan:
```powershell
cd uji_keamanan
python run_all.py
```
Atau jalankan per modul secara terpisah, misalnya:
```powershell
python test_01_auth_and_headers.py
python test_02_tenant_isolation.py
```
