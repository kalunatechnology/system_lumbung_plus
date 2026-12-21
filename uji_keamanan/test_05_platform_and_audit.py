"""Test 05: Pemisahan Role Platform Staff & Audit Trail."""

from helper import SecurityReport, api_request, login_as


def run():
    print("\n[05] Uji Pemisahan Role Platform Staff & Audit")
    rep = SecurityReport("05_platform_and_audit")

    owner_token, _ = login_as("owner@lumbungplus.id")
    sup_token, _ = login_as("support@lumbungplus.id")
    bill_token, _ = login_as("billing@lumbungplus.id")
    op_token, _ = login_as("operator@demo.lumbungplus.id")

    st_op, _, _ = api_request("GET", "/api/platform/orgs", token=op_token)
    rep.check("User tenant (Operator) ditolak di /api/platform/orgs (403)", st_op == 403, f"(HTTP {st_op})", "Periksa requirePlatformRoles di platform.routes.js")

    st_sup_plan, _, _ = api_request("GET", "/api/platform/plans", token=sup_token)
    rep.check("PLATFORM_SUPPORT ditolak di /api/platform/plans (403)", st_sup_plan == 403, f"(HTTP {st_sup_plan})", "Batasi /plans hanya untuk PLATFORM_OWNER & BILLING_ADMIN")

    st_bill_imp, _, _ = api_request(
        "POST",
        "/api/platform/impersonate",
        {"targetUserId": "00000000-0000-0000-0000-000000000000", "reason": "Tes keamanan"},
        token=bill_token,
    )
    rep.check("BILLING_ADMIN ditolak melakukan impersonation (403)", st_bill_imp == 403, f"(HTTP {st_bill_imp})", "Batasi /impersonate hanya untuk PLATFORM_OWNER & PLATFORM_SUPPORT")

    st_aud, _, _ = api_request("GET", "/api/platform/audit?limit=5", token=owner_token)
    rep.check("PLATFORM_OWNER dapat membaca audit global (200)", st_aud == 200, f"(HTTP {st_aud})")

    return rep.summary()


if __name__ == "__main__":
    run()
