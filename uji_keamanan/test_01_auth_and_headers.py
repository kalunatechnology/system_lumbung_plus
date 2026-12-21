"""Test 01: Autentikasi, Security Headers (Helmet) & Validasi Input (Zod)."""

from helper import SecurityReport, api_request


def run():
    print("\n[01] Uji Autentikasi, Security Headers & Validasi Input")
    rep = SecurityReport("01_auth_and_headers")

    st, _, headers = api_request("GET", "/health")
    rep.check("Server healthcheck aktif", st == 200, f"(HTTP {st})", "Pastikan backend berjalan di port 4000")
    rep.check(
        "Header X-Content-Type-Options: nosniff aktif (Helmet)",
        headers.get("x-content-type-options") == "nosniff",
        f"(value={headers.get('x-content-type-options')})",
        "Pastikan app.use(helmet()) aktif di src/app.js",
    )

    protected_paths = [
        "/api/auth/me",
        "/api/admin/users",
        "/api/platform/orgs",
        "/api/reports",
        "/api/data?category=BUDGET",
    ]
    for path in protected_paths:
        st, _, _ = api_request("GET", path)
        rep.check(
            f"Akses tanpa token ditolak pada {path}",
            st == 401,
            f"(HTTP {st})",
            f"Pasang middleware authenticate pada {path}",
        )

    st, _, _ = api_request("GET", "/api/auth/me", token="token.palsu.invalid")
    rep.check("Token JWT rusak ditolak (401)", st == 401, f"(HTTP {st})", "Periksa jwt.verify di src/middlewares/auth.js")

    st, _, _ = api_request("POST", "/api/auth/login", {"email": "bukan-email", "password": "123"})
    rep.check("Validasi Zod menolak input login tidak valid (400)", st == 400, f"(HTTP {st})", "Periksa validate(loginSchema)")

    st_ref_noauth, _, _ = api_request("POST", "/api/auth/refresh")
    rep.check("Akses /api/auth/refresh tanpa token ditolak (401)", st_ref_noauth == 401, f"(HTTP {st_ref_noauth})")

    _, login_ok, _ = api_request("POST", "/api/auth/login", {"email": "operator@demo.lumbungplus.id", "password": "Password123!"})
    if login_ok.get("success") and login_ok.get("data", {}).get("token"):
        st_ref_ok, ref_body, _ = api_request("POST", "/api/auth/refresh", token=login_ok["data"]["token"])
        rep.check(
            "Sliding session /api/auth/refresh menerbitkan token segar (200)",
            st_ref_ok == 200 and bool(ref_body.get("data", {}).get("token")),
            f"(HTTP {st_ref_ok})",
            "Periksa endpoint POST /api/auth/refresh di auth.routes.js",
        )

    return rep.summary()


if __name__ == "__main__":
    run()
