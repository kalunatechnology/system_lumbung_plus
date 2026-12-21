"""
Skenario Android 10: PIC Logistik — Alur UI/UX Sumber Daya & Pemakaian Stok
Akun: logistik@demo.lumbungplus.id (Role: PIC_LOGISTIK, Scope: UNIT_TREE Jabar, allowPii: false)
"""

from common import api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 10: PIC LOGISTIK (SUMBER DAYA) ================")
    print('[LAYAR LOGIN] Tester PIC Logistik memasukkan email "logistik@demo.lumbungplus.id" dan password, lalu menekan tombol "Masuk".')
    token, user = login_as("logistik@demo.lumbungplus.id")

    print(f"[MENU ANDROID] Aplikasi membaca permissions[] = {user.get('permissions')} -> Menampilkan menu: Dasbor, Sumber Daya, & Agenda.")
    print("[LAYAR SUMBER DAYA] Tester membuka daftar stok logistik wilayah Jawa Barat...")
    st, res = api_request("GET", "/api/ops/resources", token=token)
    resources = res.get("data", [])
    log_result("Muat daftar stok logistik wilayah Jabar", st, 200, f"total_item={len(resources)}")

    if resources:
        item = resources[0]
        print(f'[LAYAR SUMBER DAYA] Tester memilih "{item["name"]}" (stok={item["stockQty"]}), menekan "Catat Pemakaian 1 {item["unitMeasure"]}"...')
        st_u, u_res = api_request(
            "POST",
            "/api/ops/resources/usages",
            {
                "resourceId": item["id"],
                "qtyUsed": 1,
                "notes": "[Android UI] Uji catat pemakaian logistik",
            },
            token=token,
        )
        new_stock = u_res.get("data", {}).get("resource", {}).get("stockQty")
        log_result("Catat pemakaian logistik (stok berkurang transaksional)", st_u, 201, f"stok_baru={new_stock}")

    print("[LAYAR RIWAYAT] Tester melihat riwayat pemakaian logistik & agenda kegiatan...")
    st_h, h_res = api_request("GET", "/api/ops/resources/usages", token=token)
    log_result("Muat riwayat pemakaian logistik", st_h, 200, f"total={len(h_res.get('data', []))}")

    st_e, e_res = api_request("GET", "/api/ops/events", token=token)
    log_result("Muat jadwal agenda kegiatan wilayah", st_e, 200, f"total={len(e_res.get('data', []))}")

    print("[GUARD UI/API] Jika PIC Logistik mencoba membuka BUDGET, sistem menolak...")
    st_b, _ = api_request("GET", "/api/data?category=BUDGET", token=token)
    log_result("PIC Logistik ditolak di BUDGET (wajib 403)", st_b, 403)


if __name__ == "__main__":
    main()
