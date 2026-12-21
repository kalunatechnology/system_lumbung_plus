"""
Skenario User 5: Pembatasan Admin Wilayah & PII Guard Eksternal
- Bagian A: adminwilayah@demo.lumbungplus.id (UNIT_TREE Jabar) dibatasi membuat sub-unit di luar Jabar & dilarang privilege escalation ke SUPER_ADMIN
- Bagian B: donor@demo.lumbungplus.id (allowPii=false) & manajemen@demo.lumbungplus.id hanya mendapat data aman (tanpa PII mentah)
"""

from common import api_request, log_result, login_as


def main():
    print("--- Bagian A: Admin Wilayah (UNIT_TREE Jabar) ---")
    aw_token, _ = login_as("adminwilayah@demo.lumbungplus.id")

    st_root, root_res = api_request(
        "POST",
        "/api/admin/units",
        {"code": "UNIT-ROOT-ILEGAL", "name": "Root Ilegal", "unitType": "REGION"},
        token=aw_token,
    )
    log_result("Admin Wilayah buat root unit tanpa parent (wajib 403)", st_root, 403, root_res.get("message", ""))

    # Cek privilege escalation ke SUPER_ADMIN
    _, roles_res = api_request("GET", "/api/admin/roles", token=aw_token)
    super_role = next((r for r in roles_res.get("data", []) if r["code"] == "SUPER_ADMIN"), None)
    _, units_res = api_request("GET", "/api/admin/units", token=aw_token)
    jabar_unit = next((u for u in units_res.get("data", []) if u["code"] == "UNIT-JABAR"), None)

    if super_role and jabar_unit:
        st_esc, esc_res = api_request(
            "POST",
            "/api/admin/users",
            {
                "email": "eskalasi@demo.lumbungplus.id",
                "password": "Password123!",
                "fullName": "Tes Eskalasi",
                "roles": [{"roleId": super_role["id"]}],
                "unitScopes": [{"unitId": jabar_unit["id"]}],
            },
            token=aw_token,
        )
        log_result("Admin Wilayah angkat user jadi SUPER_ADMIN (wajib 403)", st_esc, 403, esc_res.get("message", ""))

    print("\n--- Bagian B: Donor Eksternal & Manajemen (allowPii=false) ---")
    donor_token, _ = login_as("donor@demo.lumbungplus.id")
    st_d_dash, _ = api_request("GET", "/api/analytics/dashboard", token=donor_token)
    log_result("Donor baca ringkasan dashboard", st_d_dash, 200)

    st_d_res, d_res = api_request("GET", "/api/data?category=RESIDENT", token=donor_token)
    log_result("Donor baca RESIDENT (wajib 403)", st_d_res, 403, d_res.get("message", ""))

    man_token, _ = login_as("manajemen@demo.lumbungplus.id")
    st_exp, exp_res = api_request("GET", "/api/analytics/export", token=man_token)
    sample_email = exp_res.get("data", [{}])[0].get("author", {}).get("email") if exp_res.get("data") else "-"
    log_result("Manajemen ekspor laporan (email PII termasking)", st_exp, 200, f"author.email={sample_email}")


if __name__ == "__main__":
    main()
