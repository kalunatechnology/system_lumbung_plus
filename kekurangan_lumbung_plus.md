Secara keseluruhan, **fondasi RBAC V2 dan multi-tenant pada `system_lumbung_plus-master` sudah cukup rapi untuk operasional umum** (pemisahan Platform vs Tenant, `scope_level`, `allow_pii`, `is_external`, `expires_at`, dan sesi *impersonation*). Namun, **untuk standar Enterprise Regional Campaign Management System dan kepatuhan UU PDP / PP No. 33 Tahun 2026, rancangan role dan mekanismenya belum sepenuhnya sesuai standar** karena masih mencampur beberapa tugas sensitif (*Segregation of Duties*) dan belum memiliki batas domain kampanye yang utuh.

### 1. Evaluasi Standar Role Aktual vs Ideal

Berdasarkan `backend/prisma/seed.js` dan `MATRIKS_AUDIT_ROLE_DAN_USER.md`, sistem saat ini memiliki **3 role platform** dan **11 role tenant**.

| Layer | Role Saat Ini | Status Standar | Catatan Desain / Celah |
| --- | --- | --- | --- |
| Platform | `PLATFORM_OWNER`, `BILLING_ADMIN`, `PLATFORM_SUPPORT` | **Sudah sesuai** | Pemisahan billing dan impersonation sudah tepat; pastikan `PLATFORM_SUPPORT` selalu *break-glass* (alasan wajib, TTL pendek, tanpa akses permanen ke PII bisnis). |
| Tenant — Pusat | `SUPER_ADMIN` (`*`) | **Perlu diperketat** | Akses wildcard `*` terlalu luas bila tidak dibatasi *dual-control* untuk ekspor massal PII, ubah role, atau hapus/arsip data penting. |
| Tenant — Pusat | `ADMINISTRATOR` | **Belum sesuai (SoD)** | Memegang `units:manage`, `users:manage`, **sekaligus** `budget:manage` dan `resident:manage`. Idealnya admin organisasi tidak mengelola kas maupun data pribadi warga. |
| Tenant — Pusat | `MANAJEMEN` | **Cukup baik, kurang aksi** | Bersifat pemantau + `analytics:export` (`allowPii: false`), sudah bagus. Namun belum ada role operasional **`CAMPAIGN_DIRECTOR` / `CAMPAIGN_MANAGER`** yang merancang kampanye, target induk, dan menyetujui *Planning*. |
| Tenant — Wilayah | `ADMIN_WILAYAH` | **Perlu penyesuaian** | Saat ini punya `allowPii: true` + `users:manage` + `events:manage` + `resources:manage`. Untuk prinsip *least privilege*, admin cabang cukup mengelola akun/unit wilayahnya tanpa akses PII mentah. |
| Tenant — Wilayah | `KOORDINATOR_WILAYAH` | **Belum sesuai (SoD)** | Memegang `tasks:manage`, `events:manage`, `resources:manage`, **dan** `reports:verify` sekaligus. Pembuat/pengarah kegiatan seharusnya tidak memverifikasi sendiri laporan kegiatannya; pisahkan verifikasi ke **`FIELD_SUPERVISOR`** (atau *four-eyes principle*). |
| Tenant — Fungsi | `BENDAHARA` | **Perlu diperketat** | `budget:read` + `budget:manage` masih digabung dalam satu role tanpa pemisahan *Maker* (pengaju/pencatat) dan *Checker/Approver* (penyetuju pengeluaran). |
| Tenant — Fungsi | `PIC_LOGISTIK` | **Sudah sesuai** | Terbatas `UNIT_TREE` dan `allowPii: false`, sudah mengikuti *least privilege*. |
| Tenant — Fungsi | `DATA_VERIFIER` | **Perlu diperketat** | Memegang `resident:read`, `resident:manage`, **dan** `resident:verify` sekaligus dengan `allowPii: true`. Sebaiknya dipisah antara penginput (`DATA_ENTRY`) dan verifikator (`DATA_VERIFIER`). |
| Tenant — Lapangan | `OPERATOR` | **Belum sesuai (PII)** | Sudah tepat memakai `scopeLevel: 'OWN'`, tetapi masih memiliki `allowPii: true` + `resident:read`. Seharusnya hanya melihat data operasional tugas pribadinya (atau PII ter-masking/terbatas hanya penerima di tugas aktifnya). |
| Tenant — Eksternal | `AUDITOR`, `DONOR` | **Sudah sesuai** | Keduanya `isExternal: true`, *read-only*, dan `allowPii: false`. Pastikan `AUDITOR` tetap mendapat *hash/ID* referensi tanpa eksposur data sensitif mentah. |

**Role standar enterprise yang saat ini belum ada di rancangan:**

* **`CAMPAIGN_DIRECTOR`** (otoritas penutupan kampanye, persetujuan pagu & perencanaan).
* **`CAMPAIGN_MANAGER`** (manajemen siklus kampanye 12 tahap, target induk, dan penugasan wilayah).
* **`UNIT_COORDINATOR`** (penjadwalan tim/kegiatan level sub-unit/posko di bawah Koordinator Wilayah).
* **`FIELD_SUPERVISOR`** (verifikator laporan lapangan terpisah dari pengelola tugas).
* **`M&E_OFFICER`** (pemantauan indikator mutu, deviasi target vs aktual, dan evaluasi tanpa hak ubah data lapangan).

### 2. Evaluasi Mekanisme Inti vs Standar Arsitektur

* **Pemisahan Wilayah Administratif vs Struktur Organisasi (`Belum sesuai`)**: `schema.prisma` saat ini hanya punya satu tabel pohon `org_units` (`path`, `depth`). Standar sistem regional wajib memisahkan **`GeographicArea`** (kode Kepmendagri berversi/SCD Type 2 agar pemekaran/perpindahan desa tidak menggeser histori) dari **`OrganizationalUnit`** (struktur operasional dinamis seperti Posko/Korwil/Tim).
* **Siklus Hidup Kampanye & Anti-Double Counting (`Belum sesuai`)**: Saat ini alur operasional berhenti pada `events` → `tasks` → `field_reports` + `resources`/`resource_usages`. Belum ada entitas **`Campaign`**, **`CampaignRegion`**, **`CampaignTarget`** (pemisahan metrik aditif vs non-aditif agar progres agregat tidak salah hitung), dan **`IssueIncident`** (pelacakan kendala + SLA resolusi).
* **Mekanisme Approval & Anti-Self-Approval (`Belum sesuai`)**: Verifikasi hanya menempel pada `field_reports` (`SUBMITTED` → `REVISION` / `VALIDATED`). Belum ada mesin **`Approval`** generik untuk *stage-gate* perencanaan, aktivitas berbiaya, pengeluaran anggaran, maupun penutupan kampanye dengan larangan `approver_id === requester_id`.
* **Pengelolaan Anggaran (`Belum sesuai`)**: Data anggaran saat ini disimpan sebagai `DataRecord` (`category: BUDGET`) bertipe JSON bebas. Standar akuntansi operasional membutuhkan tabel terstruktur **`CampaignBudget`** dan **`CampaignExpense`** bersifat *append-only* (koreksi lewat jurnal pembalik), *hard budget guard*, dan persetujuan berjenjang.
* **Multi-Role Context Switch (`Belum sesuai`)**: Secara konsep sudah bagus ada `POST /api/auth/switch-context`, namun di `backend/src/middlewares/auth.js`, ketika klien tidak mengirim `x-active-role-id`, seluruh izin dari semua role aktif digabung dengan *scope* terluas (`pickWidestScope`). Standarnya harus **strict single active context** (*deny-by-default* — satu sesi aktif = satu role + satu scope unit/wilayah).
* **Isolasi Database & Sinkronisasi Offline (`Perlu keputusan arsitektur`)**:
* Sistem saat ini berjalan di **MySQL + Prisma 5.22.0** dengan isolasi tenant di lapisan aplikasi (`AsyncLocalStorage` + `$extends`). Jika tetap di MySQL, kamu tidak bisa memakai *native* PostgreSQL `FORCE RLS` maupun `EXCLUDE USING gist`, sehingga pencegahan bentrok penugasan dan kebocoran tenant wajib dikunci ketat di *transaction/service layer* (serta menutup celah `findUnique`/`update`/`delete` by ID). Jika ingin isolasi *fail-closed* di level DB, rancang migrasi ke PostgreSQL.
* Belum ada mekanisme **`SyncOperation`** (`client_mutation_id` idempoten) untuk antrean *offline-first* lapangan, dan `FieldReport` belum menyimpan status `DRAFT` maupun versi revisi *append-only*.


* **Kepatuhan UU PDP / PP No. 33 Tahun 2026 (`Belum lengkap`)**: Belum ada rancangan **`ConsentRecord`** (bukti dasar pemrosesan & SLA penarikan persetujuan ≤3×24 jam), kebijakan retensi media/data otomatis, *audit log* wajib saat ekspor CSV atau baca PII sensitif, dan aturan eksplisit bahwa skor GPS/foto hanya menjadi indikator bagi *human reviewer* (bukan penolakan otomatis).

### 3. Prinsip Rancangan Target yang Direkomendasikan

1. **Terapkan 4 Lapis Otorisasi yang Jelas**: *Platform SaaS* (infra/kuota) → *Pusat/Organisasi* (`Director`, `Manager`, `Org Admin`, `Finance`, `M&E`) → *Wilayah/Unit* (`Regional Coordinator`, `Unit Coordinator`, `Field Supervisor`, `PIC Logistik`, `Data Verifier`) → *Lapangan & Eksternal* (`Field Officer`, `Auditor`, `Donor`).
2. **Kunci *Segregation of Duties* (SoD)**: Pisahkan pembuat/pengaju (*Maker*), verifikator lapangan/data (*Verifier*), dan penyetuju biaya/keputusan (*Approver*). Cabut `allowPii: true` dari role manajerial/admin cabang yang tidak wajib melihat NIK atau nomor rekening mentah.
3. **Kunci Hirarki Data Tunggal**: `Campaign` → `CampaignRegion` (terikat `geo_version` & `org_unit`) → `CampaignTarget` → `CampaignActivity` → `FieldExecution` → `FieldEvidence` & `FieldReport` → `IssueIncident`.

Kalau kamu mau, saya bisa buatkan **dokumen cetak biru final (revisi role matrix, pemisahan SoD, dan alur mekanisme 12 tahap)** dalam format Markdown/HTML yang siap dijadikan acuan resmi tim sebelum masuk tahap perbaikan kode.