"""Test 04: PII Masking & Keamanan Upload File (MIME Filter)."""

from helper import TINY_PNG_BYTES, SecurityReport, api_request, login_as, upload_multipart


def run():
    print("\n[04] Uji PII Masking & Filter MIME Upload")
    rep = SecurityReport("04_pii_and_upload")

    man_token, _ = login_as("manajemen@demo.lumbungplus.id")
    st_exp, exp_res, _ = api_request("GET", "/api/analytics/export", token=man_token)
    rows = exp_res.get("data", [])
    if rows:
        author_email = rows[0].get("author", {}).get("email")
        rep.check(
            "Ekspor Manajemen (allowPii=false) menyamarkan email author",
            author_email == "[TERMASKING]",
            f"(author.email={author_email})",
            "Periksa masking email di analytics.service.js",
        )
    else:
        rep.check("Ekspor Manajemen mengembalikan 200", st_exp == 200, f"(HTTP {st_exp})")

    op_token, _ = login_as("operator@demo.lumbungplus.id")

    st_html, html_body = upload_multipart(
        "/api/reports/upload", "file", "bad.html", b"<html>x</html>", "text/html", op_token
    )
    rep.check(
        "Upload file text/html ditolak (400 + pesan MIME)",
        st_html == 400 and "tipe file tidak diizinkan" in str(html_body.get("message", "")).lower(),
        f"(HTTP {st_html})",
        "Periksa ALLOWED_MIME_TYPES fileFilter pada multer di reports.routes.js",
    )

    st_js, js_body = upload_multipart(
        "/api/reports/upload", "file", "bad.js", b"console.log(1)", "application/javascript", op_token
    )
    rep.check(
        "Upload file application/javascript ditolak (400 + pesan MIME)",
        st_js == 400 and "tipe file tidak diizinkan" in str(js_body.get("message", "")).lower(),
        f"(HTTP {st_js})",
        "Periksa ALLOWED_MIME_TYPES fileFilter pada multer di reports.routes.js",
    )

    st_png, _ = upload_multipart(
        "/api/reports/upload", "file", "valid.png", TINY_PNG_BYTES, "image/png", op_token
    )
    rep.check(
        "Upload gambar image/png yang valid diterima (201)",
        st_png == 201,
        f"(HTTP {st_png})",
        "Periksa konfigurasi multer & kuota storage di reports.controller.js",
    )

    return rep.summary()


if __name__ == "__main__":
    run()
