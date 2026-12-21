"""
Skenario Android 13: Ganti Password & Unduh Ekspor CSV (PII-Safe)
- Operator mengganti password di layar Profil -> Pengaturan Akun, lalu mengembalikannya ke Password123!
- Manajemen mengunduh laporan evaluasi format CSV (/api/analytics/export?format=csv)
"""

import urllib.request
from common import BASE_URL, api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 13: GANTI PASSWORD & EKSPOR CSV ================")
    print('[LAYAR PROFIL] Operator masuk dengan "operator@demo.lumbungplus.id", membuka menu "Ganti Password"...')
    op_token, _ = login_as("operator@demo.lumbungplus.id")

    print("[SLIDING SESSION] Aplikasi Android memanggil POST /api/auth/refresh di background agar sesi 30 hari tetap aktif...")
    st_ref, ref_res = api_request("POST", "/api/auth/refresh", token=op_token)
    log_result("Sliding session refresh menerbitkan token baru", st_ref, 200, f"has_token={bool(ref_res.get('data', {}).get('token'))}")
    if st_ref == 200 and ref_res.get("data", {}).get("token"):
        op_token = ref_res["data"]["token"]

    st_ch1, _ = api_request(
        "PATCH",
        "/api/auth/change-password",
        {"currentPassword": "Password123!", "newPassword": "PasswordBaru456!"},
        token=op_token,
    )
    log_result("Operator ganti password ke PasswordBaru456!", st_ch1, 200)

    print("[LAYAR PROFIL] Mengembalikan password ke Password123! agar akun demo tetap konsisten...")
    st_ch2, _ = api_request(
        "PATCH",
        "/api/auth/change-password",
        {"currentPassword": "PasswordBaru456!", "newPassword": "Password123!"},
        token=op_token,
    )
    log_result("Kembalikan password ke Password123!", st_ch2, 200)

    print('\n[LAYAR EKSPOR] Manajemen masuk dengan "manajemen@demo.lumbungplus.id", lalu menekan tombol "Ekspor CSV"...')
    man_token, _ = login_as("manajemen@demo.lumbungplus.id")
    req = urllib.request.Request(
        f"{BASE_URL}/api/analytics/export?format=csv",
        headers={"Authorization": f"Bearer {man_token}"},
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        csv_text = resp.read().decode("utf-8")
        content_type = resp.headers.get("Content-Type", "")
        is_csv = "text/csv" in content_type and csv_text.startswith("id,status,unit")
        no_pii_email = "operator@demo.lumbungplus.id" not in csv_text
        log_result(
            "Unduh CSV berhasil & bebas email PII mentah",
            resp.status if (is_csv and no_pii_email) else 500,
            200,
            f"content_type={content_type} | rows={len(csv_text.splitlines()) - 1}",
        )


if __name__ == "__main__":
    main()
