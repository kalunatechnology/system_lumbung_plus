"""
Skenario Android 08: Bendahara — Alur UI/UX Modul Anggaran (/dashboard/anggaran)
Akun: bendahara@demo.lumbungplus.id (Role: BENDAHARA, Scope: ORG, allowPii: false)
"""

from common import api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 08: BENDAHARA (ANGGARAN) ================")
    print('[LAYAR LOGIN] Tester Bendahara memasukkan email "bendahara@demo.lumbungplus.id" dan password, lalu menekan tombol "Masuk".')
    token, user = login_as("bendahara@demo.lumbungplus.id")

    print(f"[MENU ANDROID] Aplikasi membaca permissions[] = {user.get('permissions')} -> Menampilkan menu: Dasbor & Rancangan Anggaran.")
    print("[LAYAR DASBOR] Tester melihat ringkasan KPI organisasi...")
    st, _ = api_request("GET", "/api/analytics/dashboard", token=token)
    log_result("Buka layar Dasbor Umum", st, 200)

    print("[LAYAR ANGGARAN] Tester membuka tab Rancangan Anggaran untuk melihat daftar pos...")
    st, list_res = api_request("GET", "/api/data?category=BUDGET", token=token)
    log_result("Muat daftar pos anggaran (BUDGET)", st, 200, f"total={len(list_res.get('data', []))}")

    print('[LAYAR ANGGARAN] Tester menekan tombol "+ Catat Pengeluaran", mengisi form pos baru, lalu menekan "Simpan"...')
    st_c, created = api_request(
        "POST",
        "/api/data",
        {
            "category": "BUDGET",
            "payload": {
                "name": "[Android UI] Pengadaan Tenda Posko",
                "planned": 50000000,
                "realized": 15000000,
                "status": "Sesuai Rencana",
            },
        },
        token=token,
    )
    log_result("Simpan pos anggaran baru", st_c, 201)

    if st_c == 201:
        rec_id = created["data"]["id"]
        print('[LAYAR ANGGARAN] Tester menekan tombol "Hapus" pada pos uji coba untuk membersihkan data...')
        st_d, _ = api_request("DELETE", f"/api/data/{rec_id}", token=token)
        log_result("Hapus pos anggaran uji coba", st_d, 200)

    print("[GUARD UI/API] Jika Bendahara mencoba membuka Database Penduduk (RESIDENT), sistem menolak...")
    st_r, res_r = api_request("GET", "/api/data?category=RESIDENT", token=token)
    log_result("Bendahara ditolak di RESIDENT (wajib 403)", st_r, 403, res_r.get("message", ""))


if __name__ == "__main__":
    main()
