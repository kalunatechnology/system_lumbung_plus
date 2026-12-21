"""Test 07: Validasi Input Ketat, Boundary Values, Malformed UUID & Rate-Limit Headers."""

from helper import SecurityReport, api_request, login_as


def run():
    print("\n[07] Uji Validasi Input Ketat, Nilai Negatif, UUID Rusak & Rate-Limit Headers")
    rep = SecurityReport("07_input_validation")

    admin_token, _ = login_as("superadmin@demo.lumbungplus.id")
    koord_token, _ = login_as("koordinator@demo.lumbungplus.id")
    op_token, _ = login_as("operator@demo.lumbungplus.id")

    # 1. Rate-limit headers pada /api/auth/login
    _, _, login_headers = api_request(
        "POST",
        "/api/auth/login",
        {"email": "operator@demo.lumbungplus.id", "password": "Password123!"},
    )
    rep.check(
        "Header RateLimit aktif pada /api/auth/login",
        "ratelimit-limit" in login_headers,
        f"(limit={login_headers.get('ratelimit-limit')}, remaining={login_headers.get('ratelimit-remaining')})",
        "Pastikan loginLimiter dipasang di auth.routes.js",
    )

    # 2. Unknown endpoint -> 404 terstruktur
    st_404, body_404, _ = api_request("GET", "/api/endpoint-tidak-ada", token=admin_token)
    rep.check("Endpoint tidak dikenal mengembalikan 404 JSON", st_404 == 404 and body_404.get("success") is False, f"(HTTP {st_404})")

    # 3. Malformed UUID tidak boleh menyebabkan 500
    for method, path, payload in [
        ("PATCH", "/api/admin/users/bukan-uuid", {"fullName": "Test"}),
        ("PATCH", "/api/reports/bukan-uuid/verify", {"decision": "VALIDATED"}),
        ("PATCH", "/api/ops/tasks/bukan-uuid/status", {"status": "DONE"}),
    ]:
        st, _, _ = api_request(method, path, payload, token=admin_token)
        rep.check(f"Malformed UUID ditangani aman tanpa 500 ({path})", st in (400, 404), f"(HTTP {st})", "Pastikan errorHandler menangani Prisma error")

    # 4. Invalid Enum Values (Zod 400)
    st_e1, _, _ = api_request("POST", "/api/data", {"category": "ILEGAL", "payload": {}}, token=admin_token)
    rep.check("Enum category ilegal pada /api/data ditolak (400)", st_e1 == 400, f"(HTTP {st_e1})")

    st_e2, _, _ = api_request("PATCH", "/api/ops/tasks/00000000-0000-0000-0000-000000000000/status", {"status": "HACKED"}, token=admin_token)
    rep.check("Enum status tugas ilegal ditolak (400)", st_e2 == 400, f"(HTTP {st_e2})")

    st_e3, _, _ = api_request("PATCH", "/api/reports/00000000-0000-0000-0000-000000000000/verify", {"decision": "APPROVE_ALL"}, token=koord_token)
    rep.check("Enum decision verifikasi ilegal ditolak (400)", st_e3 == 400, f"(HTTP {st_e3})")

    # 5. Nilai negatif / nol pada stok & pemakaian
    st_n1, _, _ = api_request(
        "POST",
        "/api/ops/resources",
        {"name": "Tes Negatif", "category": "Logistik", "stockQty": -10, "unitMeasure": "pcs"},
        token=admin_token,
    )
    rep.check("Stok negatif (-10) ditolak (400)", st_n1 == 400, f"(HTTP {st_n1})")

    st_n2, _, _ = api_request(
        "POST",
        "/api/ops/resources/usages",
        {"resourceId": "00000000-0000-0000-0000-000000000000", "qtyUsed": -5},
        token=admin_token,
    )
    rep.check("Pemakaian logistik negatif (-5) ditolak (400)", st_n2 == 400, f"(HTTP {st_n2})")

    st_n3, _, _ = api_request(
        "POST",
        "/api/ops/resources/usages",
        {"resourceId": "00000000-0000-0000-0000-000000000000", "qtyUsed": 0},
        token=admin_token,
    )
    rep.check("Pemakaian logistik nol (0) ditolak (400)", st_n3 == 400, f"(HTTP {st_n3})")

    # 6. Summary terlalu pendek pada laporan
    st_s, _, _ = api_request("POST", "/api/reports", {"summary": "ok"}, token=op_token)
    rep.check("Summary laporan < 5 karakter ditolak (400)", st_s == 400, f"(HTTP {st_s})")

    return rep.summary()


if __name__ == "__main__":
    run()
