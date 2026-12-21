"""
Skenario Android 11: Super Admin — Alur UI/UX Manajemen Organisasi (/dashboard/organisasi)
Akun: superadmin@demo.lumbungplus.id (Role: SUPER_ADMIN, Scope: ORG, permissions: ['*'])
"""

from common import api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 11: SUPER ADMIN (ORGANISASI & AKSES) ================")
    print('[LAYAR LOGIN] Tester Super Admin memasukkan email "superadmin@demo.lumbungplus.id" dan password, lalu menekan tombol "Masuk".')
    token, user = login_as("superadmin@demo.lumbungplus.id")

    print(f"[MENU ANDROID] Aplikasi membaca permissions[] = {user.get('permissions')} -> Menampilkan seluruh 8 menu tenant termasuk Organisasi & Akses.")

    print("[TAB UNIT ORGANISASI] Tester membuka struktur Unit-Tree organisasi...")
    st_u, u_res = api_request("GET", "/api/admin/units", token=token)
    units = u_res.get("data", [])
    log_result("Muat seluruh unit organisasi (ORG scope)", st_u, 200, f"units={[u['code'] for u in units]}")

    print("[TAB USER & PENUGASAN] Tester membuka daftar seluruh anggota organisasi...")
    st_us, us_res = api_request("GET", "/api/admin/users", token=token)
    log_result("Muat seluruh user organisasi", st_us, 200, f"total_users={len(us_res.get('data', []))}")

    print("[TAB ROLE & PERMISSIONS] Tester membuka daftar 11 role V2 & hak aksesnya...")
    st_r, r_res = api_request("GET", "/api/admin/roles", token=token)
    log_result("Muat daftar role & permissions", st_r, 200, f"total_roles={len(r_res.get('data', []))}")

    print("[TAB AUDIT TRAIL] Tester membuka riwayat aktivitas & audit organisasi...")
    st_a, a_res = api_request("GET", "/api/admin/audit?limit=10", token=token)
    log_result("Muat audit trail organisasi", st_a, 200, f"total_logs={len(a_res.get('data', []))}")

    print("[GUARD UI/API] Super Admin tenant tetap ditolak mengakses panel Platform Global...")
    st_p, p_res = api_request("GET", "/api/platform/orgs", token=token)
    log_result("Super Admin tenant ditolak di /api/platform/orgs (wajib 403)", st_p, 403, p_res.get("message", ""))


if __name__ == "__main__":
    main()
