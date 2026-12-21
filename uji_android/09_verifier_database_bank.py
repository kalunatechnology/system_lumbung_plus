"""
Skenario Android 09: Verifikator Data — Alur UI/UX Database Bank (/dashboard/database-bank)
Akun: verifier@demo.lumbungplus.id (Role: DATA_VERIFIER, Scope: UNIT_TREE Jabar, allowPii: true)
"""

from common import api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 09: VERIFIKATOR DATA (DATABASE BANK) ================")
    print('[LAYAR LOGIN] Tester Verifikator memasukkan email "verifier@demo.lumbungplus.id" dan password, lalu menekan tombol "Masuk".')
    token, user = login_as("verifier@demo.lumbungplus.id")

    print(f"[MENU ANDROID] Aplikasi membaca permissions[] = {user.get('permissions')} | allowPii = {user.get('allowPii')}.")
    print("[LAYAR DATABASE BANK] Tester membuka daftar penduduk di wilayah Jawa Barat & turunannya...")
    st, res = api_request("GET", "/api/data?category=RESIDENT", token=token)
    rows = res.get("data", [])
    sample_nik = rows[0]["payload"].get("nik") if rows else "-"
    log_result("Muat data penduduk wilayah Jabar (PII asli tampil)", st, 200, f"total={len(rows)} | sample_nik={sample_nik}")

    print('[LAYAR DATABASE BANK] Tester menekan "+ Tambah Penduduk", mengisi NIK, Nama, Domisili, lalu menekan "Simpan"...')
    st_c, created = api_request(
        "POST",
        "/api/data",
        {
            "category": "RESIDENT",
            "payload": {
                "nik": "3273010101900001",
                "noHp": "081200001111",
                "name": "[Android UI] Warga Uji Bandung",
                "domicile": "Coblong, Kota Bandung",
                "province": "Jawa Barat",
                "category": "Prioritas Tinggi",
                "need": "Bantuan pangan",
                "status": "Terverifikasi",
            },
        },
        token=token,
    )
    log_result("Simpan data penduduk baru (RESIDENT)", st_c, 201)

    if st_c == 201:
        rec_id = created["data"]["id"]
        print('[LAYAR DATABASE BANK] Tester menghapus data uji coba setelah verifikasi...')
        st_d, _ = api_request("DELETE", f"/api/data/{rec_id}", token=token)
        log_result("Hapus data penduduk uji coba", st_d, 200)

    print("[GUARD UI/API] Jika Verifikator mencoba membuka Rancangan Anggaran (BUDGET), sistem menolak...")
    st_b, res_b = api_request("GET", "/api/data?category=BUDGET", token=token)
    log_result("Verifikator ditolak di BUDGET (wajib 403)", st_b, 403, res_b.get("message", ""))


if __name__ == "__main__":
    main()
