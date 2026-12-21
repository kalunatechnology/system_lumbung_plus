"""Test 03: RBAC Granular, Pemisahan Modul Sensitif, Unit-Tree & Anti-Privilege Escalation."""

from helper import SecurityReport, api_request, login_as


def run():
    print("\n[03] Uji RBAC, Modul Sensitif, Unit-Tree & Anti-Privilege Escalation")
    rep = SecurityReport("03_rbac_and_escalation")

    op_token, _ = login_as("operator@demo.lumbungplus.id")
    ben_token, _ = login_as("bendahara@demo.lumbungplus.id")
    donor_token, _ = login_as("donor@demo.lumbungplus.id")
    aw_token, _ = login_as("adminwilayah@demo.lumbungplus.id")
    koord_token, _ = login_as("koordinator@demo.lumbungplus.id")

    st, b_body, _ = api_request("GET", "/api/data?category=BUDGET", token=op_token)
    rep.check("Operator ditolak mengakses BUDGET (403 + pesan BUDGET)", st == 403 and "BUDGET" in str(b_body.get("message", "")), f"(HTTP {st})", "Cek assertCategoryPermission di data.service.js")

    st, r_body, _ = api_request("GET", "/api/data?category=RESIDENT", token=ben_token)
    rep.check("Bendahara ditolak mengakses RESIDENT (403 + pesan RESIDENT)", st == 403 and "RESIDENT" in str(r_body.get("message", "")), f"(HTTP {st})", "Cek assertCategoryPermission di data.service.js")

    st, _, _ = api_request("GET", "/api/admin/audit", token=donor_token)
    rep.check("Donor ditolak mengakses Audit Trail (403)", st == 403, f"(HTTP {st})", "Cek requirePermission('audit:read') di admin.routes.js")

    _, k_units, _ = api_request("GET", "/api/admin/units", token=koord_token)
    k_codes = [u["code"] for u in k_units.get("data", [])]
    rep.check(
        "Koordinator Wilayah Jabar tidak melihat UNIT-JATENG",
        "UNIT-JATENG" not in k_codes,
        f"(visible={k_codes})",
        "Periksa buildScopeFilter dan allowedUnitIds di auth.js",
    )

    # Anti-Privilege Escalation: Admin Wilayah mencoba mengangkat user menjadi SUPER_ADMIN
    _, roles_res, _ = api_request("GET", "/api/admin/roles", token=aw_token)
    super_role = next((r for r in roles_res.get("data", []) if r["code"] == "SUPER_ADMIN"), None)
    _, aw_units, _ = api_request("GET", "/api/admin/units", token=aw_token)
    jabar = next((u for u in aw_units.get("data", []) if u["code"] == "UNIT-JABAR"), None)

    if super_role and jabar:
        st_esc, esc_body, _ = api_request(
            "POST",
            "/api/admin/users",
            {
                "email": "test-eskalasi-sec@demo.lumbungplus.id",
                "password": "Password123!",
                "fullName": "Test Eskalasi",
                "roles": [{"roleId": super_role["id"]}],
                "unitScopes": [{"unitId": jabar["id"]}],
            },
            token=aw_token,
        )
        esc_msg = str(esc_body.get("message", ""))
        rep.check(
            "Anti-Privilege Escalation menolak pemberian role SUPER_ADMIN (403 + pesan escalation)",
            st_esc == 403 and "privilege escalation" in esc_msg.lower(),
            f"(HTTP {st_esc}, msg='{esc_msg}')",
            "Periksa validateRoleAssignments di admin.service.js",
        )

    return rep.summary()


if __name__ == "__main__":
    run()
