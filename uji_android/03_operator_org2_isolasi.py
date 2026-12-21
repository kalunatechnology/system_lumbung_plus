"""
Skenario User 3: Operator Organisasi 2 (operator@nusantara.lumbungplus.id)
- Menguji pembatasan organisasi (Multi-Tenant Isolation) antara NUSANTARA-ORG dan LUMBUNG-DEMO
- Menguji presign-download lintas organisasi wajib ditolak (403)
"""

from common import api_request, log_result, login_as


def main():
    token, user = login_as("operator@nusantara.lumbungplus.id")
    my_org_id = user["organizationId"]

    st, rep_res = api_request("GET", "/api/reports", token=token)
    reports = rep_res.get("data", [])
    summaries = [r["summary"] for r in reports]
    log_result("Operator Org 2 hanya lihat laporan NUSANTARA-ORG", st, 200, f"total={len(reports)} | {summaries}")

    st_u, unit_res = api_request("GET", "/api/admin/units", token=token)
    log_result("Operator Org 2 lihat unit miliknya", st_u, 200, f"units={[u['code'] for u in unit_res.get('data', [])]}")

    # Uji akses media milik organisasi lain (prefix UUID palsu)
    foreign_key = "00000000-0000-0000-0000-000000000000/media/rahasia.png"
    st_dl, dl_res = api_request(
        "GET", f"/api/reports/presign-download?key={foreign_key}", token=token
    )
    log_result("Presign-download lintas organisasi (wajib 403)", st_dl, 403, dl_res.get("message", ""))

    # Uji akses media milik organisasi sendiri
    own_key = f"{my_org_id}/media/contoh.png"
    st_own, _ = api_request(
        "GET", f"/api/reports/presign-download?key={own_key}", token=token
    )
    log_result("Presign-download organisasi sendiri", st_own, 200)


if __name__ == "__main__":
    main()
