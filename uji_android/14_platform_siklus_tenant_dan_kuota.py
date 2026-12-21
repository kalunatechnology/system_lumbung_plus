"""
Skenario Android 14: Platform Owner — Siklus Hidup Tenant & Penegakan Kuota SaaS
Narasi UI/UX untuk manajemen tenant dari klien mobile/Android.
"""

import time
from common import api_request, log_result, login_as


def main():
    print("\n================ SKENARIO 14: SIKLUS HIDUP TENANT & KUOTA SAAS ================")
    print('[LAYAR LOGIN] Platform Owner masuk dengan "owner@lumbungplus.id" dan menekan "Masuk"...')
    owner_token, _ = login_as("owner@lumbungplus.id")

    suffix = str(int(time.time()))[-6:]
    org_code = f"MOB-ORG-{suffix}"
    admin_email = f"admin-{suffix}@mobile.lumbungplus.id"

    print(f'[LAYAR PLATFORM] Owner menekan "+ Onboarding Organisasi", mengisi kode "{org_code}" & paket STARTER...')
    st_onb, onb_res = api_request(
        "POST",
        "/api/platform/orgs",
        {
            "code": org_code,
            "name": f"Organisasi Mobile {suffix}",
            "status": "ACTIVE",
            "planCode": "STARTER",
            "adminFullName": f"Super Admin {suffix}",
            "adminEmail": admin_email,
            "adminPassword": "Password123!",
        },
        token=owner_token,
    )
    log_result("Onboarding tenant baru berhasil", st_onb, 201)
    if st_onb != 201:
        return

    org_id = onb_res["data"]["organization"]["id"]

    print(f'[LAYAR PLATFORM] Owner mengubah status "{org_code}" menjadi SUSPENDED...')
    st_sus, _ = api_request("PATCH", f"/api/platform/orgs/{org_id}", {"status": "SUSPENDED"}, token=owner_token)
    log_result("Ubah status tenant ke SUSPENDED", st_sus, 200)

    print(f'[LAYAR LOGIN] Admin "{admin_email}" mencoba masuk saat tenant SUSPENDED...')
    st_blk, blk_res = api_request("POST", "/api/auth/login", {"email": admin_email, "password": "Password123!"})
    log_result("Login tenant SUSPENDED ditolak (wajib 403)", st_blk, 403, blk_res.get("message", ""))

    print(f'[LAYAR PLATFORM] Owner mengaktifkan kembali "{org_code}" & mengatur kuota customMaxUnits=1...')
    api_request("PATCH", f"/api/platform/orgs/{org_id}", {"status": "ACTIVE"}, token=owner_token)
    st_qset, _ = api_request(
        "PATCH", f"/api/platform/orgs/{org_id}/subscription", {"customMaxUnits": 1}, token=owner_token
    )
    log_result("Atur kuota customMaxUnits=1", st_qset, 200)

    tenant_token, _ = login_as(admin_email)
    print('[LAYAR ORGANISASI] Admin tenant mencoba menambah unit ke-2 (melebihi kuota 1 unit)...')
    st_over, over_res = api_request(
        "POST",
        "/api/admin/units",
        {"code": "UNIT-EXTRA", "name": "Unit Ekstra", "unitType": "REGION"},
        token=tenant_token,
    )
    log_result("Pembuatan unit melebihi kuota ditolak (wajib 403)", st_over, 403, over_res.get("message", ""))


if __name__ == "__main__":
    main()
