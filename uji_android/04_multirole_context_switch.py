"""
Skenario User 4: Multi-Role & Multi-Unit (multirole@demo.lumbungplus.id)
- Memiliki 2 role: KOORDINATOR_WILAYAH (Jabar & Jateng) dan PIC_LOGISTIK
- Menguji POST /api/auth/switch-context untuk berpindah role dan unit aktif
"""

from common import api_request, log_result, login_as


def main():
    token, user = login_as("multirole@demo.lumbungplus.id")
    roles = user.get("roles", [])
    unit_scopes = user.get("unitScopes", [])
    print(f"Roles tersedia: {[r['code'] for r in roles]}")
    print(f"Unit scopes: {[u['unitCode'] for u in unit_scopes]}")

    if len(roles) >= 2:
        pic_role = next((r for r in roles if r["code"] == "PIC_LOGISTIK"), roles[1])
        st_sw, sw_res = api_request(
            "POST",
            "/api/auth/switch-context",
            {"roleId": pic_role["id"]},
            token=token,
        )
        new_token = sw_res["data"]["token"]
        new_perms = sw_res["data"]["user"]["permissions"]
        log_result("Switch ke role PIC_LOGISTIK", st_sw, 200, f"perms={new_perms}")

        # Sebagai PIC_LOGISTIK, tidak punya izin reports:verify
        st_rep, _ = api_request("GET", "/api/reports", token=new_token)
        log_result("PIC_LOGISTIK akses /api/reports (dibatasi)", st_rep, 403)

        st_res, _ = api_request("GET", "/api/ops/resources", token=new_token)
        log_result("PIC_LOGISTIK akses /api/ops/resources", st_res, 200)

    if len(unit_scopes) >= 2:
        jateng_scope = next((u for u in unit_scopes if u["unitCode"] == "UNIT-JATENG"), unit_scopes[1])
        st_u, u_res = api_request(
            "POST",
            "/api/auth/switch-context",
            {"unitId": jateng_scope["unitId"]},
            token=token,
        )
        log_result("Switch unit aktif ke UNIT-JATENG", st_u, 200, f"unit={u_res['data']['user']['unit']['code']}")


if __name__ == "__main__":
    main()
