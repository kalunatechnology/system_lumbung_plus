"""Test 06: Edge Cases — Header Forgery, Revoked Impersonation, Path Traversal & Mass Assignment."""

from helper import SecurityReport, api_request, login_as


def run():
    print("\n[06] Uji Edge Cases Keamanan (Header Forgery, Impersonation, Path Traversal, Mass Assignment)")
    rep = SecurityReport("06_edge_cases")

    admin_token, admin_user = login_as("superadmin@demo.lumbungplus.id")
    op_token, op_user = login_as("operator@demo.lumbungplus.id")
    sup_token, _ = login_as("support@lumbungplus.id")

    # 1. Header Forgery: Operator mengirim X-Active-Role-Id milik SUPER_ADMIN
    super_role_id = admin_user["role"]["id"]
    st_hdr, hdr_body, _ = api_request(
        "GET",
        "/api/auth/me",
        token=op_token,
        extra_headers={"X-Active-Role-Id": super_role_id},
    )
    rep.check(
        "Header forgery X-Active-Role-Id milik role lain ditolak (403 + pesan role aktif)",
        st_hdr == 403 and "role aktif" in str(hdr_body.get("message", "")).lower(),
        f"(HTTP {st_hdr})",
        "Periksa validasi requestedRoleId di src/middlewares/auth.js",
    )

    # 2. Path Traversal pada presign-download
    traversal_key = f"{op_user['organizationId']}/media/../../other-org/secret.png"
    st_trav, trav_body, _ = api_request(
        "GET",
        f"/api/reports/presign-download?key={traversal_key}",
        token=op_token,
    )
    rep.check(
        "Path traversal (../) pada presign-download ditolak (403 + pesan key tidak valid)",
        st_trav == 403 and "key tidak valid" in str(trav_body.get("message", "")).lower(),
        f"(HTTP {st_trav})",
        "Tolak karakter '..' dan '\\\\' di storage.service.js",
    )

    # 3. Revokasi Sesi Impersonation
    st_imp, imp_res, _ = api_request(
        "POST",
        "/api/platform/impersonate",
        {"targetUserId": op_user["id"], "reason": "Uji revokasi sesi", "durationMinutes": 10},
        token=sup_token,
    )
    if st_imp == 201:
        imp_token = imp_res["data"]["token"]
        session_id = imp_res["data"]["session"]["id"]
        api_request("POST", f"/api/platform/impersonate/{session_id}/end", token=sup_token)

        st_after, after_body, _ = api_request("GET", "/api/auth/me", token=imp_token)
        rep.check(
            "Token impersonation yang sudah diakhiri langsung ditolak (401 + pesan impersonation)",
            st_after == 401 and "impersonation" in str(after_body.get("message", "")).lower(),
            f"(HTTP {st_after})",
            "Periksa validasi session.endedAt === null di src/middlewares/auth.js",
        )

    # 4. Mass Assignment / Organization Override pada POST /api/data
    fake_org_id = "00000000-0000-0000-0000-000000000000"
    st_ma, ma_res, _ = api_request(
        "POST",
        "/api/data",
        {
            "organizationId": fake_org_id,
            "category": "BUDGET",
            "payload": {"name": "[Sec Test] Mass Assignment", "planned": 1000, "realized": 0},
        },
        token=admin_token,
    )
    if st_ma == 201:
        saved_org_id = ma_res["data"]["organizationId"]
        rec_id = ma_res["data"]["id"]
        rep.check(
            "Mass assignment organizationId diabaikan (tetap terkunci ke tenant pengirim)",
            saved_org_id == admin_user["organizationId"],
            f"(saved_org={saved_org_id})",
            "Pastikan Zod membuang field tak dikenal & Prisma Extension memaksa organizationId",
        )
        api_request("DELETE", f"/api/data/{rec_id}", token=admin_token)
    else:
        rep.check("Mass assignment request ditangani aman", st_ma in (400, 403), f"(HTTP {st_ma})")

    return rep.summary()


if __name__ == "__main__":
    run()
