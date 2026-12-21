"""
Skenario User 6: Platform Staff — Penyesuaian Organisasi, Kuota SaaS & Impersonation Audit
- owner@lumbungplus.id (PLATFORM_OWNER) & billing@lumbungplus.id (BILLING_ADMIN): kelola paket & kuota organisasi
- support@lumbungplus.id (PLATFORM_SUPPORT): sesi impersonation ke user tenant & verifikasi audit log impersonatorId
"""

from common import api_request, log_result, login_as


def main():
    print("--- Bagian A: Billing Admin Cek Paket & Penyesuaian Subscription ---")
    bill_token, _ = login_as("billing@lumbungplus.id")

    st_p, plans_res = api_request("GET", "/api/platform/plans", token=bill_token)
    plans = plans_res.get("data", [])
    log_result("Billing Admin lihat paket SaaS", st_p, 200, f"plans={[p['code'] for p in plans]}")

    st_o, orgs_res = api_request("GET", "/api/platform/orgs", token=bill_token)
    orgs = orgs_res.get("data", [])
    log_result("Billing Admin lihat daftar organisasi", st_o, 200, f"orgs={[o['code'] for o in orgs]}")

    # Billing Admin dilarang melakukan impersonation (khusus OWNER & SUPPORT)
    st_imp_deny, deny_res = api_request(
        "POST",
        "/api/platform/impersonate",
        {"targetUserId": "00000000-0000-0000-0000-000000000000", "reason": "Tes akses"},
        token=bill_token,
    )
    log_result("Billing Admin impersonate (wajib 403)", st_imp_deny, 403, deny_res.get("message", ""))

    print("\n--- Bagian B: Platform Support Impersonation & Audit Trail ---")
    sup_token, _ = login_as("support@lumbungplus.id")

    # Ambil detail LUMBUNG-DEMO untuk mencari target user lewat owner atau platform orgs
    owner_token, _ = login_as("owner@lumbungplus.id")
    demo_org = next((o for o in orgs if o["code"] == "LUMBUNG-DEMO"), None)
    if not demo_org:
        print("Organisasi LUMBUNG-DEMO tidak ditemukan.")
        return

    # Login sementara sebagai operator demo untuk tahu userId-nya
    _, op_user = login_as("operator@demo.lumbungplus.id")

    st_imp, imp_res = api_request(
        "POST",
        "/api/platform/impersonate",
        {
            "targetUserId": op_user["id"],
            "reason": "Troubleshooting kendala laporan Android",
            "durationMinutes": 15,
        },
        token=sup_token,
    )
    log_result("Platform Support mulai sesi impersonation", st_imp, 201)

    if st_imp == 201:
        imp_token = imp_res["data"]["token"]
        session_id = imp_res["data"]["session"]["id"]

        # Aksi di tenant menggunakan token impersonation
        st_act, _ = api_request("GET", "/api/ops/tasks?mine=true", token=imp_token)
        log_result("Akses tenant memakai token impersonation", st_act, 200)

        # Akhiri sesi impersonation
        st_end, _ = api_request("POST", f"/api/platform/impersonate/{session_id}/end", token=sup_token)
        log_result("Platform Support akhiri sesi impersonation", st_end, 200)

        # Cek audit log global mencatat impersonatorId
        st_aud, aud_res = api_request("GET", "/api/platform/audit?limit=5", token=owner_token)
        has_imp_log = any(a.get("impersonatorId") for a in aud_res.get("data", []))
        log_result("Audit log mencatat impersonatorId", st_aud, 200, f"impersonatorRecorded={has_imp_log}")


if __name__ == "__main__":
    main()
