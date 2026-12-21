# Skema Pengujian Terpadu — Sistem Lumbung Plus V2

Skema ini diadaptasi dari **Backend Testing (Microservice) - Developer Handbook** (*Testing Pyramid*) dan diselaraskan dengan arsitektur **Express + Prisma (MySQL) + Next.js BFF + Android**.

---

## 1. Piramida Pengujian (4 Lapisan)

```text
            /\
           /  \      4. E2E & Security QA (uji_android/ + uji_keamanan/)
          /----\        - Golden paths Android + Multi-Tenant + RBAC + PII
         /      \    3. Consumer-Driven Contract (backend/tests/contract/)
        /--------\      - Memastikan kontrak JSON Web & Android tidak patah
       /          \  2. Integration & Persistence (backend/tests/integration/)
      /------------\    - Jalur sukses & error Express + Prisma MySQL
     /              \ 1. Unit Tests (backend/tests/unit/)
    /----------------\   - Cepat (<100ms), tanpa DB/network (Scope, PII, CSV)
```

---

## 2. Pemetaan Layer & Perintah Manual

### Layer 1: Unit Tests (Tanpa Server & Tanpa Database)
- **Lokasi**: `backend/tests/unit/accessControl.test.js`
- **Yang diuji**: `buildScopeFilter`, `assertUnitAccess`, `maskPiiRecord`, dan `toCsv` (PII email masking).
- **Perintah**:
  ```powershell
  cd backend
  npm run test:unit
  ```

### Layer 2: Consumer-Driven Contract Tests (Kontrak Web & Android)
- **Lokasi**: `backend/tests/contract/android_web_contract.test.js`
- **Yang diuji**: Kontrak `/health`, `POST /api/auth/login`, `GET /api/auth/me` (`platformRole`, `roles`, `unitScopes`, `permissions[]`, `effectiveScopeLevel`, `allowPii`), dan format error `{ success: false, message }`.
- **Prasyarat**: Server `backend` sedang berjalan (`npm run dev`).
- **Perintah**:
  ```powershell
  cd backend
  npm run test:contract
  ```

### Layer 3: Integration & Persistence Tests (Express + MySQL)
- **Lokasi**: `backend/tests/integration/persistence_and_rbac.test.js`
- **Yang diuji**: Jalur sukses CRUD ke MySQL (`POST` → `DELETE` cleanup) serta jalur error `400` (Zod) dan `403` (RBAC `BUDGET`).
- **Perintah**:
  ```powershell
  cd backend
  npm run test:integration
  ```

### Layer 4A: E2E Golden Path Android (`uji_android/`)
- **Lokasi**: `uji_android/01_operator_org1.py` s/d `06_platform_penyesuaian_org.py`
- **Yang diuji**: Seluruh alur bisnis Android per user (Login, Tugas Saya, Upload Foto, BPMN Laporan `SUBMITTED` → `REVISION` → `VALIDATED`, Context Switcher, Isolasi Org 1 vs Org 2, dan Impersonation).
- **Perintah**:
  ```powershell
  cd uji_android
  python 01_operator_org1.py
  python 02_koordinator_wilayah_org1.py
  python 03_operator_org2_isolasi.py
  python 04_multirole_context_switch.py
  python 05_admin_wilayah_dan_pii_guard.py
  python 06_platform_penyesuaian_org.py
  ```

### Layer 4B: Security QA Suite (`uji_keamanan/`)
- **Lokasi**: `uji_keamanan/run_all.py` (`test_01` s/d `test_05`)
- **Yang diuji**: Helmet headers, `401` tanpa/token rusak, isolasi multi-tenant + `presign-download`, pemisahan modul `BUDGET`/`RESIDENT`, anti-privilege escalation, PII masking, filter MIME upload, dan pemisahan role Platform Staff.
- **Perintah**:
  ```powershell
  cd uji_keamanan
  python run_all.py
  ```
