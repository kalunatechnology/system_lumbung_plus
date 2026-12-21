"""
Skenario 07: Security QA Check — Verifikasi Kontrol Keamanan Backend V2
Menguji:
1. Akses tanpa token & token tidak valid (wajib 401)
2. Validasi input Zod menolak payload tidak valid (wajib 400)
3. Filter MIME Type upload menolak tipe file non-gambar/non-PDF (wajib 400)
4. Isolasi Multi-Tenant presign-download lintas organisasi (wajib 403)
5. Pemisahan modul sensitif & anti-privilege escalation (wajib 403)
"""

from common import api_request, log_result, login_as, upload_multipart


def main():
    print("=== Security QA Check — Backend Lumbung Plus V2 ===")

    # 1. Tanpa token & token rusak
    st, _ = api_request("GET", "/api/auth/me")
    log_result("Akses /api/auth/me tanpa token", st, 401)

    st, _ = api_request("GET", "/api/auth/me", token="invalid.jwt.token")
    log_result("Akses /api/auth/me dengan token tidak valid", st, 401)

    # 2. Validasi input Zod pada login
    st, res = api_request("POST", "/api/auth/login", {"email": "bukan-email", "password": "123"})
    log_result("Validasi Zod menolak format email/password tidak valid", st, 400, res.get("message", ""))

    # 3. Login Operator & uji filter MIME upload
    op_token, _ = login_as("operator@demo.lumbungplus.id")

    st_up, up_res = upload_multipart(
        "/api/reports/upload",
        "file",
        "script_terlarang.html",
        b"<html>test</html>",
        "text/html",
        op_token,
    )
    log_result("Filter MIME menolak upload text/html", st_up, 400, up_res.get("message", ""))

    # 4. Isolasi lintas organisasi pada presign-download
    st_dl, dl_res = api_request(
        "GET",
        "/api/reports/presign-download?key=00000000-0000-0000-0000-000000000000/media/x.png",
        token=op_token,
    )
    log_result("Presign-download lintas organisasi ditolak", st_dl, 403, dl_res.get("message", ""))

    # 5. Pemisahan modul sensitif (Operator -> BUDGET)
    st_b, b_res = api_request("GET", "/api/data?category=BUDGET", token=op_token)
    log_result("Operator akses BUDGET ditolak", st_b, 403, b_res.get("message", ""))

    print("\nSelesai. Pastikan seluruh baris di atas berstatus [PASS].")


if __name__ == "__main__":
    main()
