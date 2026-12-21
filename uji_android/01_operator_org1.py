"""
Skenario User 1: Operator Organisasi 1 (operator@demo.lumbungplus.id)
- Scope: OWN (hanya melihat tugas & laporan miliknya di LUMBUNG-DEMO)
- Uji pemisahan modul: boleh RESIDENT (200), ditolak di BUDGET (403) & ADMIN/PLATFORM (403)
- Uji upload foto & kirim laporan lapangan (SUBMITTED)
"""

from common import TINY_PNG_BYTES, api_request, log_result, login_as, upload_multipart


def main():
    token, _ = login_as("operator@demo.lumbungplus.id")

    st, res = api_request("GET", "/api/data?category=RESIDENT", token=token)
    log_result("Operator baca RESIDENT", st, 200, f"total={len(res.get('data', []))}")

    st, res = api_request("GET", "/api/data?category=BUDGET", token=token)
    log_result("Operator baca BUDGET (dibatasi)", st, 403, res.get("message", ""))

    st, res = api_request("GET", "/api/admin/users", token=token)
    log_result("Operator akses daftar user admin (dibatasi)", st, 403, res.get("message", ""))

    st, res = api_request("GET", "/api/platform/orgs", token=token)
    log_result("Operator akses platform (dibatasi)", st, 403, res.get("message", ""))

    st, res = api_request("GET", "/api/ops/tasks?mine=true", token=token)
    tasks = res.get("data", [])
    log_result("Operator lihat tugas saya", st, 200, f"total={len(tasks)}")
    if tasks:
        st_upd, _ = api_request(
            "PATCH",
            f"/api/ops/tasks/{tasks[0]['id']}/status",
            {"status": "IN_PROGRESS"},
            token=token,
        )
        log_result("Operator update status tugas sendiri", st_upd, 200)

    st_up, up_res = upload_multipart(
        "/api/reports/upload", "file", "operator_foto.png", TINY_PNG_BYTES, "image/png", token
    )
    log_result("Operator upload foto lampiran", st_up, 201, up_res.get("data", {}).get("key", ""))

    if st_up == 201:
        att = {
            "url": up_res["data"]["url"],
            "filename": up_res["data"]["filename"],
            "mimeType": up_res["data"]["mimeType"],
        }
        st_rep, rep_res = api_request(
            "POST",
            "/api/reports",
            {"summary": "[User 01] Laporan lapangan Operator Bandung.", "attachments": [att]},
            token=token,
        )
        log_result("Operator kirim laporan baru", st_rep, 201, f"status={rep_res.get('data', {}).get('status')}")


if __name__ == "__main__":
    main()
