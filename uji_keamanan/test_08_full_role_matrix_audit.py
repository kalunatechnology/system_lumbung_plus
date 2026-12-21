"""Test 08: Audit Matriks Penolakan Lintas Seluruh Role V2."""

from helper import SecurityReport, api_request, login_as


def run():
    print("\n[08] Uji Matriks Batas Akses Lintas Role V2")
    rep = SecurityReport("08_full_role_matrix")

    matrix = [
        ("bendahara@demo.lumbungplus.id", "GET", "/api/admin/audit", 403, "Bendahara ditolak di Audit Trail"),
        ("bendahara@demo.lumbungplus.id", "GET", "/api/reports", 403, "Bendahara ditolak di Reports"),
        ("logistik@demo.lumbungplus.id", "GET", "/api/data?category=BUDGET", 403, "PIC Logistik ditolak di BUDGET"),
        ("logistik@demo.lumbungplus.id", "GET", "/api/data?category=RESIDENT", 403, "PIC Logistik ditolak di RESIDENT"),
        ("verifier@demo.lumbungplus.id", "GET", "/api/data?category=BUDGET", 403, "Verifier ditolak di BUDGET"),
        ("verifier@demo.lumbungplus.id", "GET", "/api/admin/audit", 403, "Verifier ditolak di Audit Trail"),
        ("manajemen@demo.lumbungplus.id", "GET", "/api/data?category=RESIDENT", 403, "Manajemen ditolak di RESIDENT"),
        ("manajemen@demo.lumbungplus.id", "POST", "/api/admin/roles", 403, "Manajemen ditolak membuat Role"),
        ("auditor@demo.lumbungplus.id", "GET", "/api/admin/audit", 200, "Auditor diizinkan baca Audit Trail"),
        ("auditor@demo.lumbungplus.id", "GET", "/api/data?category=RESIDENT", 403, "Auditor ditolak di RESIDENT"),
        ("donor@demo.lumbungplus.id", "GET", "/api/data?category=BUDGET", 403, "Donor ditolak di BUDGET"),
        ("donor@demo.lumbungplus.id", "GET", "/api/reports", 403, "Donor ditolak di Reports"),
        ("operator@demo.lumbungplus.id", "GET", "/api/analytics/export", 403, "Operator ditolak Ekspor Analitik"),
        ("koordinator@demo.lumbungplus.id", "GET", "/api/admin/audit", 403, "Koordinator ditolak di Audit Trail"),
    ]

    token_cache = {}
    for email, method, path, expected_status, label in matrix:
        if email not in token_cache:
            token_cache[email], _ = login_as(email)
        body = {"code": "TEST", "name": "Test", "permissions": []} if method == "POST" else None
        st, _, _ = api_request(method, path, body, token=token_cache[email])
        rep.check(label, st == expected_status, f"(HTTP {st}, expected {expected_status})")

    return rep.summary()


if __name__ == "__main__":
    run()
