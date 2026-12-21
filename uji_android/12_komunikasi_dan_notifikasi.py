"""
Skenario Android 12: Saluran Komunikasi & Notifikasi Unit (UC-12)
- Koordinator Wilayah mengirim pengumuman ke unit turunannya (UNIT-BANDUNG)
- Operator di UNIT-BANDUNG membuka layar Notifikasi dan menerima pesan tersebut
- Operator ditolak mengirim pengumuman (403)
- Operator Organisasi 2 tidak melihat pesan Organisasi 1 (isolasi multi-tenant)
"""

from common import api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 12: SALURAN KOMUNIKASI & NOTIFIKASI ================")
    print('[LAYAR LOGIN] Koordinator Wilayah masuk dengan "koordinator@demo.lumbungplus.id"...')
    koord_token, _ = login_as("koordinator@demo.lumbungplus.id")

    _, units_res = api_request("GET", "/api/admin/units", token=koord_token)
    bandung = next((u for u in units_res.get("data", []) if u["code"] == "UNIT-BANDUNG"), None)
    target_unit_id = bandung["id"] if bandung else None

    judul_pesan = "[Android UI] Instruksi Apel Pagi Posko Bandung"
    print(f'[LAYAR KOMUNIKASI] Koordinator menekan "+ Kirim Pengumuman" ke UNIT-BANDUNG ("{judul_pesan}")...')
    st_send, _ = api_request(
        "POST",
        "/api/communications",
        {
            "targetUnitId": target_unit_id,
            "title": judul_pesan,
            "message": "Harap seluruh operator Posko Bandung melakukan sinkronisasi foto sebelum pukul 09.00 WIB.",
        },
        token=koord_token,
    )
    log_result("Koordinator kirim pengumuman ke UNIT-BANDUNG", st_send, 201)

    print('\n[LAYAR LOGIN] Operator masuk dengan "operator@demo.lumbungplus.id" lalu membuka tab "Notifikasi"...')
    op_token, _ = login_as("operator@demo.lumbungplus.id")
    st_read, read_res = api_request("GET", "/api/communications", token=op_token)
    titles = [c["title"] for c in read_res.get("data", [])]
    found = judul_pesan in titles
    log_result("Operator menerima pengumuman di layar Notifikasi", st_read if found else 404, 200, f"ditemukan={found}")

    print("[GUARD UI/API] Operator mencoba mengirim pengumuman (tidak punya izin communications:create)...")
    st_deny, deny_res = api_request(
        "POST",
        "/api/communications",
        {"title": "Tes Ilegal", "message": "Seharusnya ditolak"},
        token=op_token,
    )
    log_result("Operator ditolak mengirim pengumuman (wajib 403)", st_deny, 403, deny_res.get("message", ""))

    print('\n[ISOLASI ORG] Operator Org 2 ("operator@nusantara.lumbungplus.id") membuka tab Notifikasi...')
    op2_token, _ = login_as("operator@nusantara.lumbungplus.id")
    st_org2, org2_res = api_request("GET", "/api/communications", token=op2_token)
    org2_titles = [c["title"] for c in org2_res.get("data", [])]
    leaked = judul_pesan in org2_titles
    log_result("Pengumuman Org 1 tidak bocor ke Org 2", st_org2 if not leaked else 500, 200, f"bocor={leaked}")


if __name__ == "__main__":
    main()
