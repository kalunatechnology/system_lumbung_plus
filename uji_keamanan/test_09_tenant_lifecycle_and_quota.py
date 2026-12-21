"""Test 09: Siklus Hidup Manajemen Tenant (Onboarding, Suspend Lock & Penegakan Kuota SaaS)."""

import time
from helper import SecurityReport, api_request, login_as


def run():
    print("\n[09] Uji Siklus Hidup Tenant (Onboarding -> Suspend Lock -> Kuota SaaS)")
    rep = SecurityReport("09_tenant_lifecycle_and_quota")

    owner_token, _ = login_as("owner@lumbungplus.id")
    suffix = str(int(time.time()))[-6:]
    org_code = f"TENANT-QA-{suffix}"
    admin_email = f"admin-{suffix}@qa.lumbungplus.id"

    # 1. Onboarding Tenant Baru
    st_onb, onb_res, _ = api_request(
        "POST",
        "/api/platform/orgs",
        {
            "code": org_code,
            "name": f"Tenant QA {suffix}",
            "status": "ACTIVE",
            "planCode": "STARTER",
            "adminFullName": f"Admin QA {suffix}",
            "adminEmail": admin_email,
            "adminPassword": "Password123!",
        },
        token=owner_token,
    )
    rep.check("Platform Owner onboarding tenant baru (201)", st_onb == 201, f"(HTTP {st_onb})")
    if st_onb != 201:
        return rep.summary()

    org_id = onb_res["data"]["organization"]["id"]

    # 2. Login sebagai Super Admin tenant baru
    st_l1, l1_res, _ = api_request("POST", "/api/auth/login", {"email": admin_email, "password": "Password123!"})
    rep.check("Super Admin tenant baru berhasil login (200)", st_l1 == 200, f"(HTTP {st_l1})")
    tenant_token = l1_res["data"]["token"]

    # 3. Suspend tenant -> login wajib ditolak 403 SUSPENDED
    st_sus, _, _ = api_request("PATCH", f"/api/platform/orgs/{org_id}", {"status": "SUSPENDED"}, token=owner_token)
    rep.check("Platform Owner suspend tenant (200)", st_sus == 200, f"(HTTP {st_sus})")

    st_blocked, blocked_res, _ = api_request("POST", "/api/auth/login", {"email": admin_email, "password": "Password123!"})
    rep.check(
        "Login akun tenant SUSPENDED ditolak (403 + pesan SUSPENDED)",
        st_blocked == 403 and "suspended" in str(blocked_res.get("message", "")).lower(),
        f"(HTTP {st_blocked})",
        "Periksa pengecekan organization.status === 'SUSPENDED' di auth.service.js",
    )

    # 4. Aktifkan kembali -> set customMaxUnits = 1 -> buat unit baru wajib ditolak 403 kuota
    api_request("PATCH", f"/api/platform/orgs/{org_id}", {"status": "ACTIVE"}, token=owner_token)
    st_sub, _, _ = api_request(
        "PATCH",
        f"/api/platform/orgs/{org_id}/subscription",
        {"customMaxUnits": 1},
        token=owner_token,
    )
    rep.check("Platform Owner atur customMaxUnits=1 pada tenant (200)", st_sub == 200, f"(HTTP {st_sub})")

    st_q, q_res, _ = api_request(
        "POST",
        "/api/admin/units",
        {"code": "UNIT-OVER-QUOTA", "name": "Unit Melebihi Kuota", "unitType": "REGION"},
        token=tenant_token,
    )
    rep.check(
        "Penegakan kuota SaaS menolak pembuatan unit melebihi batas (403 + pesan kuota)",
        st_q == 403 and "kuota unit" in str(q_res.get("message", "")).lower(),
        f"(HTTP {st_q}, msg='{q_res.get('message', '')}')",
        "Periksa enforceOrgQuota di admin.service.js",
    )

    return rep.summary()


if __name__ == "__main__":
    run()
