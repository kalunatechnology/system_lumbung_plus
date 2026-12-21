"""
Master Simulator Flow Aplikasi Android — Sistem Lumbung Plus V2 (Full Role-Parity)
Menjalankan seluruh 13 skenario modular (01 s/d 13) secara berurutan dalam 1 eksekusi.
"""

import importlib
import sys
from common import api_request

SCENARIO_MODULES = [
    ("01_operator_org1", "Operator Org 1 (OWN Scope, Tugas, Upload Foto, Kirim Laporan)"),
    ("02_koordinator_wilayah_org1", "Koordinator Wilayah Jabar (UNIT_TREE & Verifikasi BPMN)"),
    ("03_operator_org2_isolasi", "Operator Org 2 (Isolasi Multi-Tenant & Presign Download)"),
    ("04_multirole_context_switch", "Multi-Role & Multi-Unit Context Switcher"),
    ("05_admin_wilayah_dan_pii_guard", "Admin Wilayah, Anti-Privilege Escalation & PII Guard"),
    ("06_platform_penyesuaian_org", "Platform Staff (Billing, Support, Owner & Impersonation Audit)"),
    ("07_security_qa_check", "Security QA Check (Auth, Zod, MIME Filter, Cross-Tenant)"),
    ("08_bendahara_anggaran", "Bendahara — UI/UX Modul Rancangan Anggaran (BUDGET)"),
    ("09_verifier_database_bank", "Verifikator Data — UI/UX Database Bank (RESIDENT + PII)"),
    ("10_pic_logistik_sumber_daya", "PIC Logistik — UI/UX Sumber Daya & Pemakaian Stok"),
    ("11_superadmin_organisasi", "Super Admin — UI/UX Manajemen Organisasi, Unit, User & Role"),
    ("12_komunikasi_dan_notifikasi", "Saluran Komunikasi & Notifikasi Unit (UC-12)"),
    ("13_ganti_password_dan_ekspor_csv", "Ganti Password & Unduh Ekspor CSV PII-Safe"),
    ("14_platform_siklus_tenant_dan_kuota", "Platform Owner — Siklus Hidup Tenant & Kuota SaaS"),
]


def main():
    print("==========================================================================")
    print("  MASTER SIMULATOR FLOW ANDROID — SISTEM LUMBUNG PLUS V2 (13 SKENARIO)")
    print("==========================================================================")

    status, health = api_request("GET", "/health")
    print(f"[HEALTHCHECK] GET /health -> HTTP {status} | {health}")
    if status != 200:
        print("Backend Express belum berjalan di port 4000. Jalankan `npm run dev` di folder backend/.")
        sys.exit(1)

    failed_modules = []
    for idx, (mod_name, desc) in enumerate(SCENARIO_MODULES, start=1):
        print(f"\n--------------------------------------------------------------------------")
        print(f"  [{idx:02d}/13] {desc} ({mod_name}.py)")
        print(f"--------------------------------------------------------------------------")
        try:
            mod = importlib.import_module(mod_name)
            mod.main()
        except Exception as err:
            print(f"[ERROR] Modul {mod_name} gagal dijalankan: {err}")
            failed_modules.append((mod_name, str(err)))

    print("\n==========================================================================")
    if failed_modules:
        print(f"  SELESAI DENGAN {len(failed_modules)} MODUL ERROR:")
        for m, e in failed_modules:
            print(f"   - {m}: {e}")
        sys.exit(1)
    else:
        print("  SELESAI: SELURUH 13 SKENARIO FLOW ANDROID V2 BERHASIL DIJALANKAN!")
    print("==========================================================================")


if __name__ == "__main__":
    main()
