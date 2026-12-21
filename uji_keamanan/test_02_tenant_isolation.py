"""Test 02: Isolasi Multi-Tenant (LUMBUNG-DEMO vs NUSANTARA-ORG)."""

from helper import SecurityReport, api_request, login_as


def run():
    print("\n[02] Uji Isolasi Multi-Tenant (Antar-Organisasi)")
    rep = SecurityReport("02_tenant_isolation")

    org1_token, org1_user = login_as("superadmin@demo.lumbungplus.id")
    org2_token, org2_user = login_as("superadmin@nusantara.lumbungplus.id")

    _, org1_reps, _ = api_request("GET", "/api/reports", token=org1_token)
    _, org2_reps, _ = api_request("GET", "/api/reports", token=org2_token)

    org1_ids = {r["id"] for r in org1_reps.get("data", [])}
    org2_ids = {r["id"] for r in org2_reps.get("data", [])}

    rep.check(
        "Daftar laporan Org 1 dan Org 2 tidak saling tumpang tindih",
        len(org1_ids.intersection(org2_ids)) == 0,
        f"(org1={len(org1_ids)}, org2={len(org2_ids)})",
        "Periksa Prisma Tenant Extension di src/config/prisma.js",
    )

    if org1_ids:
        sample_org1_rep_id = next(iter(org1_ids))
        st_cross, cross_body, _ = api_request(
            "PATCH",
            f"/api/reports/{sample_org1_rep_id}/verify",
            {"decision": "VALIDATED", "reviewNote": "Cross tenant test"},
            token=org2_token,
        )
        msg = str(cross_body.get("message", ""))
        rep.check(
            "Super Admin Org 2 ditolak memverifikasi laporan Org 1 (404 + pesan isolasi)",
            st_cross == 404 and "tidak ditemukan" in msg.lower(),
            f"(HTTP {st_cross}, msg='{msg}')",
            "Pastikan verifyReport memfilter organizationId",
        )

    foreign_key = f"{org1_user['organizationId']}/media/test.png"
    st_dl, dl_body, _ = api_request(
        "GET", f"/api/reports/presign-download?key={foreign_key}", token=org2_token
    )
    dl_msg = str(dl_body.get("message", ""))
    rep.check(
        "Presign-download lintas organisasi ditolak (403 + pesan key organisasi)",
        st_dl == 403 and "organisasi" in dl_msg.lower(),
        f"(HTTP {st_dl}, msg='{dl_msg}')",
        "Periksa validasi prefix key di storage.service.js",
    )

    return rep.summary()


if __name__ == "__main__":
    run()
