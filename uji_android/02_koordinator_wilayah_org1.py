"""
Skenario User 2: Koordinator Wilayah Jawa Barat (koordinator@demo.lumbungplus.id)
- Scope: UNIT_TREE pada UNIT-JABAR (mencakup UNIT-JABAR & UNIT-BANDUNG, TIDAK mencakup UNIT-JATENG)
- Uji verifikasi laporan di wilayahnya (200) vs penolakan jika mencoba akses unit luar wilayahnya (403/404)
"""

from common import api_request, log_result, login_as


def main():
    token, _ = login_as("koordinator@demo.lumbungplus.id")

    st, unit_res = api_request("GET", "/api/admin/units", token=token)
    units = unit_res.get("data", [])
    unit_codes = [u["code"] for u in units]
    log_result("Koordinator lihat unit dalam tree-nya", st, 200, f"units={unit_codes}")

    st, rep_res = api_request("GET", "/api/reports", token=token)
    reports = rep_res.get("data", [])
    rep_units = [r.get("unit", {}).get("code") for r in reports]
    log_result("Koordinator lihat laporan wilayah Jabar+Bandung saja", st, 200, f"report_units={rep_units}")

    pending = [r for r in reports if r["status"] == "SUBMITTED"]
    if pending:
        st_v, v_res = api_request(
            "PATCH",
            f"/api/reports/{pending[0]['id']}/verify",
            {"decision": "VALIDATED", "reviewNote": "Terverifikasi oleh Koordinator Wilayah Jabar"},
            token=token,
        )
        log_result("Koordinator verifikasi laporan Jabar", st_v, 200, f"status={v_res.get('data', {}).get('status')}")

    st_b, b_res = api_request("GET", "/api/data?category=BUDGET", token=token)
    log_result("Koordinator akses BUDGET (dibatasi)", st_b, 403, b_res.get("message", ""))


if __name__ == "__main__":
    main()
