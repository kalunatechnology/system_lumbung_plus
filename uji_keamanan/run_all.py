"""Runner utama untuk menjalankan seluruh modul QA Keamanan Backend Lumbung Plus V2."""

import test_01_auth_and_headers
import test_02_tenant_isolation
import test_03_rbac_and_escalation
import test_04_pii_and_upload
import test_05_platform_and_audit
import test_06_edge_cases
import test_07_input_fuzz_and_validation
import test_08_full_role_matrix_audit
import test_09_tenant_lifecycle_and_quota


def main():
    print("============================================================")
    print("  SECURITY QA SUITE — BACKEND LUMBUNG PLUS V2")
    print("============================================================")

    suites = [
        test_01_auth_and_headers,
        test_02_tenant_isolation,
        test_03_rbac_and_escalation,
        test_04_pii_and_upload,
        test_05_platform_and_audit,
        test_06_edge_cases,
        test_07_input_fuzz_and_validation,
        test_08_full_role_matrix_audit,
        test_09_tenant_lifecycle_and_quota,
    ]

    total_pass = 0
    total_fail = 0
    all_findings = []

    for mod in suites:
        p, f, findings = mod.run()
        total_pass += p
        total_fail += f
        all_findings.extend(findings)

    print("\n============================================================")
    print(f"  HASIL AKHIR: {total_pass} PASS | {total_fail} FAIL")
    print("============================================================")

    if all_findings:
        print("\nDaftar Temuan yang Perlu Diperbaiki:")
        for idx, (label, detail, remediation) in enumerate(all_findings, start=1):
            print(f"  {idx}. {label} {detail}")
            if remediation:
                print(f"     Perbaikan: {remediation}")
    else:
        print("\nSemua kontrol keamanan backend V2 berjalan sesuai standar!")


if __name__ == "__main__":
    main()
