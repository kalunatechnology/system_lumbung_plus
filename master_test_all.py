#!/usr/bin/env python3
"""
MASTER TEST SUITE TERPADU — SISTEM KAMPANYE LUMBUNG PLUS (V3 · MySQL)
Menjalankan seluruh pengujian Web API, 13 Role Tenant + 3 Platform Role,
Alur Android, Maker-Checker (Anti-Self-Approval), Single Active Context,
PII Masking, dan Isolasi Multi-Tenant dalam 1 kali eksekusi.

Cara menjalankan:
  python master_test_all.py
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE_URL = os.environ.get("LUMBUNG_API_URL", "http://127.0.0.1:4000").rstrip("/")
PASSWORD = "Password123!"

STATS = {"pass": 0, "fail": 0}
TOKENS = {}


def req(method, path, token=None, body=None, headers=None):
    url = f"{BASE_URL}{path}"
    hdrs = {"Accept": "application/json"}
    if token:
        hdrs["Authorization"] = f"Bearer {token}"
    if headers:
        hdrs.update(headers)
    data = None
    if body is not None:
        hdrs["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")

    request = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    try:
        with urllib.request.urlopen(request, timeout=10) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                parsed = json.loads(raw)
            except Exception:
                parsed = {"raw": raw}
            return resp.status, dict(resp.headers), parsed
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"raw": raw}
        return e.code, dict(e.headers), parsed
    except Exception as e:
        return 0, {}, {"message": str(e)}


def upload_bytes(path, token, filename, content_bytes, content_type):
    boundary = "----LumbungMasterBoundary987654"
    parts = [
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"),
        content_bytes,
        f"\r\n--{boundary}--\r\n".encode("utf-8"),
    ]
    payload = b"".join(parts)
    url = f"{BASE_URL}{path}"
    hdrs = {
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
    }
    request = urllib.request.Request(url, data=payload, headers=hdrs, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8", errors="replace"))
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {"raw": raw}
        return e.code, parsed


def login(email):
    if email in TOKENS:
        return TOKENS[email]
    status, _, data = req("POST", "/api/auth/login", body={"email": email, "password": PASSWORD})
    if status != 200 or not data.get("success"):
        raise RuntimeError(f"Gagal login {email}: HTTP {status} | {data.get('message')}")
    token = data["data"]["token"]
    user = data["data"]["user"]
    TOKENS[email] = (token, user)
    return token, user


def check(label, condition, detail=""):
    if condition:
        STATS["pass"] += 1
        print(f"  [PASS] {label}" + (f" ({detail})" if detail else ""))
    else:
        STATS["fail"] += 1
        print(f"  [FAIL] {label}" + (f" -> {detail}" if detail else ""))


def section(title):
    print("\n" + "=" * 72)
    print(f"  {title}")
    print("=" * 72)


def main():
    print("\n" + "#" * 72)
    print("  MASTER TEST SUITE V3 — SISTEM KAMPANYE LUMBUNG PLUS (MySQL)")
    print(f"  Target Backend: {BASE_URL}")
    print("#" * 72)

    # ------------------------------------------------------------------
    # BLOK 1: HEALTHCHECK, SECURITY HEADERS & AUTH GUARD
    # ------------------------------------------------------------------
    section("BLOK 1: Healthcheck, Security Headers & Validasi Input")
    st, hdrs, body = req("GET", "/health")
    check("Server backend aktif (/health)", st == 200 and body.get("status") == "UP", f"HTTP {st}")
    if st != 200:
        print("\n[STOP] Backend tidak dapat dijangkau. Jalankan `npm run dev` di folder backend/ terlebih dahulu.")
        sys.exit(1)

    nosniff = hdrs.get("X-Content-Type-Options") or hdrs.get("x-content-type-options")
    check("Helmet header X-Content-Type-Options aktif", nosniff == "nosniff", f"value={nosniff}")

    st, _, _ = req("GET", "/api/campaigns")
    check("Akses /api/campaigns tanpa token ditolak (401)", st == 401, f"HTTP {st}")

    st, _, _ = req("POST", "/api/auth/login", body={"email": "bukan-email", "password": "1"})
    check("Validasi Zod menolak input login tidak valid (400)", st == 400, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 2: PLATFORM SAAS (3 ROLE) & IMPERSONATION AUDIT
    # ------------------------------------------------------------------
    section("BLOK 2: Platform SaaS (3 Role) & Impersonation Ter-Audit")
    owner_tok, _ = login("owner@lumbungplus.id")
    billing_tok, _ = login("billing@lumbungplus.id")
    support_tok, _ = login("support@lumbungplus.id")

    st, _, body = req("GET", "/api/platform/orgs", token=owner_tok)
    check("PLATFORM_OWNER melihat daftar tenant", st == 200 and len(body.get("data", [])) >= 2, f"orgs={len(body.get('data', []))}")

    st, _, _ = req("GET", "/api/platform/plans", token=support_tok)
    check("PLATFORM_SUPPORT ditolak mengakses /api/platform/plans (403)", st == 403, f"HTTP {st}")

    st, _, _ = req("POST", "/api/platform/impersonate", token=billing_tok, body={"targetUserId": "00000000-0000-0000-0000-000000000000", "reason": "Uji"})
    check("BILLING_ADMIN ditolak melakukan impersonation (403)", st == 403, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 3: UNIT-TREE & ANTI-PRIVILEGE ESCALATION
    # ------------------------------------------------------------------
    section("BLOK 3: Tata Kelola Unit-Tree & Anti-Privilege Escalation")
    adminwil_tok, _ = login("adminwilayah@demo.lumbungplus.id")
    st, _, units_body = req("GET", "/api/admin/units", token=adminwil_tok)
    unit_codes = [u["code"] for u in units_body.get("data", [])]
    check("ADMIN_WILAYAH Jabar hanya melihat UNIT-JABAR & turunannya", st == 200 and "UNIT-JABAR" in unit_codes and "UNIT-JATENG" not in unit_codes, f"units={unit_codes}")

    st, _, _ = req("POST", "/api/admin/units", token=adminwil_tok, body={"code": "ROOT-ILEGAL", "name": "Root Ilegal", "unitType": "HQ", "parentId": None})
    check("ADMIN_WILAYAH ditolak membuat root unit tanpa parent (403)", st == 403, f"HTTP {st}")

    st, _, roles_body = req("GET", "/api/admin/roles", token=adminwil_tok)
    sa_role = next((r for r in roles_body.get("data", []) if r["code"] == "SUPER_ADMIN"), None)
    jabar_unit = next((u for u in units_body.get("data", []) if u["code"] == "UNIT-JABAR"), None)
    if sa_role and jabar_unit:
        st, _, _ = req("POST", "/api/admin/users", token=adminwil_tok, body={
            "email": "eskalasi@demo.lumbungplus.id",
            "password": PASSWORD,
            "fullName": "Uji Eskalasi",
            "roleId": sa_role["id"],
            "unitId": jabar_unit["id"],
        })
        check("Anti-Privilege Escalation menolak pemberian role SUPER_ADMIN (403)", st == 403, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 4: KAMPANYE V3 (12 TAHAP), CHECK-IN, KENDALA & ANTI-SELF-APPROVAL
    # ------------------------------------------------------------------
    section("BLOK 4: Kampanye 12 Tahap, Check-in & Anti-Self-Approval (Maker-Checker)")
    mgr_tok, _ = login("manager@demo.lumbungplus.id")
    dir_tok, _ = login("director@demo.lumbungplus.id")
    op_tok, _ = login("operator@demo.lumbungplus.id")

    st, _, camp_body = req("GET", "/api/campaigns", token=mgr_tok)
    campaigns = camp_body.get("data", [])
    check("CAMPAIGN_MANAGER melihat daftar kampanye V3", st == 200 and len(campaigns) >= 1, f"total={len(campaigns)}")

    camp_id = campaigns[0]["id"] if campaigns else None
    if camp_id:
        st, _, ap_create = req("POST", "/api/campaigns/approvals", token=mgr_tok, body={
            "entityType": "CAMPAIGN_BUDGET_ADDENDUM",
            "entityId": camp_id,
            "notes": "Uji otomatis maker-checker dari master_test_all.py",
        })
        check("CAMPAIGN_MANAGER mengajukan Approval baru (201)", st == 201, f"HTTP {st}")
        approval_id = ap_create.get("data", {}).get("id")

        if approval_id:
            st, _, _ = req("PATCH", f"/api/campaigns/approvals/{approval_id}/decide", token=mgr_tok, body={"decision": "APPROVED"})
            check("Anti-Self-Approval: Manager ditolak menyetujui pengajuannya sendiri (403)", st == 403, f"HTTP {st}")

            st, _, ap_dec = req("PATCH", f"/api/campaigns/approvals/{approval_id}/decide", token=dir_tok, body={"decision": "APPROVED", "decisionNote": "Disetujui Director"})
            check("CAMPAIGN_DIRECTOR menyetujui pengajuan Manager (200)", st == 200 and ap_dec.get("data", {}).get("status") == "APPROVED", f"HTTP {st}")

    st, _, act_body = req("GET", "/api/campaigns/activities", token=op_tok)
    approved_acts = [a for a in act_body.get("data", []) if a.get("status") == "APPROVED"]
    check("OPERATOR melihat aktivitas kampanye berstatus APPROVED", st == 200 and len(approved_acts) >= 1, f"approved={len(approved_acts)}")

    if approved_acts:
        act_id = approved_acts[0]["id"]
        png_checkin = (
            b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
            b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01"
            b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
        )
        st_up, up_ci = upload_bytes("/api/reports/upload", op_tok, "checkin_android.png", png_checkin, "image/png")
        ci_key = up_ci.get("data", {}).get("key", "")
        check("Android/Operator upload foto bukti check-in (201)", st_up == 201 and bool(ci_key), f"key={ci_key}")

        evidences_payload = [{"fileKey": ci_key, "mimeType": "image/png", "caption": "Foto Check-in Android"}] if ci_key else []
        st, _, ci = req("POST", f"/api/campaigns/activities/{act_id}/check-in", token=op_tok, body={
            "checkInLat": -6.89,
            "checkInLng": 107.61,
            "summary": "Check-in lapangan otomatis + foto bukti",
            "evidences": evidences_payload,
        })
        ev_count = len(ci.get("data", {}).get("evidences", []))
        check("OPERATOR melakukan Check-in aktivitas APPROVED + simpan field_evidences (201)", st == 201 and ev_count >= 1, f"HTTP {st}, evidences={ev_count}")
        exec_id = ci.get("data", {}).get("id")
        if exec_id:
            st, _, co = req("PATCH", f"/api/campaigns/executions/{exec_id}/check-out", token=op_tok, body={"summary": "Selesai sosialisasi"})
            check("OPERATOR melakukan Check-out aktivitas (200)", st == 200 and co.get("data", {}).get("status") == "CHECKED_OUT", f"HTTP {st}")

    st, _, _ = req("POST", "/api/campaigns/issues", token=op_tok, body={
        "campaignId": camp_id,
        "title": "Uji Kendala Master Suite",
        "description": "Pengujian pelaporan kendala dari Operator",
        "severity": "LOW",
    })
    check("OPERATOR melaporkan kendala lapangan (201)", st == 201, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 5: SEGREGATION OF DUTIES (KEUANGAN, DATA WARGA & PII MASKING)
    # ------------------------------------------------------------------
    section("BLOK 5: Segregation of Duties Keuangan, Data Warga & PII Masking")
    fin_maker_tok, _ = login("bendahara@demo.lumbungplus.id")
    fin_app_tok, _ = login("financeapprover@demo.lumbungplus.id")
    data_entry_tok, _ = login("sekretariswilayah@demo.lumbungplus.id")
    donor_tok, _ = login("donor@demo.lumbungplus.id")
    me_tok, _ = login("manajemen@demo.lumbungplus.id")

    st, _, _ = req("GET", "/api/data?category=BUDGET", token=fin_maker_tok)
    check("BENDAHARA dapat membaca kategori BUDGET (200)", st == 200, f"HTTP {st}")

    # Uji Budgeting Engine standar Arsalynt (/api/budgets)
    st, _, b_create = req("POST", "/api/budgets", token=fin_maker_tok, body={
        "name": "Uji Pos Anggaran Master Suite",
        "budgetType": "OPERATING",
        "controlPolicy": "HARD_STOP",
        "planned": 10000000,
    })
    new_budget_id = b_create.get("data", {}).get("id")
    check("BENDAHARA buat pos anggaran DRAFT (201)", st == 201 and bool(new_budget_id), f"HTTP {st}")
    if new_budget_id:
        st, _, _ = req("POST", f"/api/budgets/{new_budget_id}/submit", token=fin_maker_tok, body={})
        check("BENDAHARA ajukan pos anggaran -> PENDING_APPROVAL (200)", st == 200, f"HTTP {st}")

        st, _, _ = req("POST", f"/api/budgets/{new_budget_id}/decide", token=fin_maker_tok, body={"decision": "APPROVED"})
        check("Anti-Self-Approval: BENDAHARA ditolak menyetujui posnya sendiri (403)", st == 403, f"HTTP {st}")

        st, _, b_app = req("POST", f"/api/budgets/{new_budget_id}/decide", token=fin_app_tok, body={"decision": "APPROVED", "note": "OK"})
        check("FINANCE_APPROVER menyetujui pos anggaran -> ACTIVE (200)", st == 200 and b_app.get("data", {}).get("lifecycleStatus") == "ACTIVE", f"HTTP {st}")

        st, _, _ = req("POST", f"/api/budgets/{new_budget_id}/reservations", token=fin_maker_tok, body={
            "amount": 15000000, "description": "Uji Over-budget HARD_STOP"
        })
        check("HARD_STOP menolak komitmen melebihi pagu tersedia (409)", st == 409, f"HTTP {st}")

        st, _, b_res = req("POST", f"/api/budgets/{new_budget_id}/reservations", token=fin_maker_tok, body={
            "amount": 4000000, "description": "Uji Komitmen Valid"
        })
        res_list = b_res.get("data", {}).get("reservations", [])
        res_id = res_list[0]["id"] if res_list else None
        check("BENDAHARA ikat dana (komitmen) valid (201)", st == 201 and bool(res_id), f"HTTP {st}")
        if res_id:
            st, _, b_lpj = req("POST", f"/api/budgets/{new_budget_id}/reservations/{res_id}/settle", token=fin_maker_tok, body={
                "action": "RECOGNIZE", "amount": 4000000, "note": "LPJ terverifikasi"
            })
            check("Pencairan/LPJ memindahkan Komitmen ke Realisasi (200)", st == 200 and b_lpj.get("data", {}).get("realized") == 4000000, f"HTTP {st}")

    st, _, _ = req("GET", "/api/data?category=RESIDENT", token=fin_maker_tok)
    check("BENDAHARA ditolak membaca kategori RESIDENT (403)", st == 403, f"HTTP {st}")

    st, _, _ = req("GET", "/api/data?category=BUDGET", token=data_entry_tok)
    check("SEKRETARIS (input data warga) ditolak membaca kategori BUDGET (403)", st == 403, f"HTTP {st}")

    st, _, _ = req("GET", "/api/data?category=RESIDENT", token=donor_tok)
    check("DONOR eksternal ditolak membaca kategori RESIDENT (403)", st == 403, f"HTTP {st}")

    st, _, exp_body = req("GET", "/api/analytics/export", token=me_tok)
    rows = exp_body.get("data", [])
    masked_ok = st == 200 and (len(rows) == 0 or rows[0].get("author", {}).get("email") == "[TERMASKING]")
    check("Ekspor MANAJEMEN (allowPii=false) menyamarkan email author", masked_ok, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 6: ALUR LAPANGAN ANDROID & WEB (UPLOAD, LAPORAN, REVISI, VALIDASI)
    # ------------------------------------------------------------------
    section("BLOK 6: Alur Lapangan Web/Android (Upload, Laporan & Verifikasi Field Supervisor)")
    sup_tok, _ = login("supervisor@demo.lumbungplus.id")
    koor_tok, _ = login("koordinator@demo.lumbungplus.id")

    st, _ = upload_bytes("/api/reports/upload", op_tok, "malicious.html", b"<script>alert(1)</script>", "text/html")
    check("Filter MIME menolak upload file text/html (400)", st == 400, f"HTTP {st}")

    png_1x1 = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01"
        b"\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    st, up_body = upload_bytes("/api/reports/upload", op_tok, "bukti_v3.png", png_1x1, "image/png")
    uploaded_key = up_body.get("data", {}).get("key", "")
    check("OPERATOR upload bukti foto PNG valid (201)", st == 201 and bool(uploaded_key), f"key={uploaded_key}")

    st, _, rep_create = req("POST", "/api/reports", token=op_tok, body={
        "summary": "Laporan lapangan V3 dari Master Test Suite",
        "attachments": [uploaded_key] if uploaded_key else [],
    })
    rep_id = rep_create.get("data", {}).get("id")
    check("OPERATOR kirim laporan lapangan -> SUBMITTED (201)", st == 201 and bool(rep_id), f"HTTP {st}")

    if rep_id:
        st, _, _ = req("PATCH", f"/api/reports/{rep_id}/verify", token=koor_tok, body={"decision": "VALIDATED"})
        check("SoD V3: KOORDINATOR_WILAYAH ditolak memverifikasi laporan (403)", st == 403, f"HTTP {st}")

        st, _, rev = req("PATCH", f"/api/reports/{rep_id}/verify", token=sup_tok, body={"decision": "REVISION", "reviewNote": "Lengkapi jumlah penerima"})
        check("FIELD_SUPERVISOR meminta revisi -> REVISION (200)", st == 200 and rev.get("data", {}).get("status") == "REVISION", f"HTTP {st}")

        st, _, resub = req("PATCH", f"/api/reports/{rep_id}/resubmit", token=op_tok, body={"summary": "Laporan lapangan V3 (sudah direvisi: 120 penerima)"})
        check("OPERATOR memperbaiki & kirim ulang -> SUBMITTED (200)", st == 200 and resub.get("data", {}).get("status") == "SUBMITTED", f"HTTP {st}")

        st, _, val = req("PATCH", f"/api/reports/{rep_id}/verify", token=sup_tok, body={"decision": "VALIDATED"})
        check("FIELD_SUPERVISOR memvalidasi final -> VALIDATED (200)", st == 200 and val.get("data", {}).get("status") == "VALIDATED", f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 7: SINGLE ACTIVE CONTEXT & SWITCH CONTEXT MULTI-ROLE
    # ------------------------------------------------------------------
    section("BLOK 7: Single Active Context & Switch Context Multi-Role")
    multi_tok, multi_user = login("multirole@demo.lumbungplus.id")
    roles_avail = multi_user.get("roles", [])
    sek_role = next((r for r in roles_avail if r["code"] == "SEKRETARIS_WILAYAH"), None)
    check("User multi-role memiliki minimal 2 role aktif", len(roles_avail) >= 2, f"roles={[r['code'] for r in roles_avail]}")

    if sek_role:
        st, _, sw = req("POST", "/api/auth/switch-context", token=multi_tok, body={"roleId": sek_role["id"]})
        new_tok = sw.get("data", {}).get("token")
        check("Switch Context ke SEKRETARIS_WILAYAH berhasil (200)", st == 200 and bool(new_tok), f"HTTP {st}")
        if new_tok:
            st, _, me_sw = req("GET", "/api/auth/me", token=new_tok)
            check("GET /api/auth/me mempertahankan activeRoleId = SEKRETARIS_WILAYAH", st == 200 and me_sw.get("data", {}).get("role", {}).get("code") == "SEKRETARIS_WILAYAH", f"role={me_sw.get('data', {}).get('role', {}).get('code')}")
            st, _, _ = req("GET", "/api/ops/resources", token=new_tok)
            check("Saat aktif sebagai SEKRETARIS, akses stok logistik (/api/ops/resources) ditolak (403)", st == 403, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 8: ISOLASI MULTI-TENANT 100% & PATH TRAVERSAL GUARD
    # ------------------------------------------------------------------
    section("BLOK 8: Isolasi Multi-Tenant (LUMBUNG-DEMO vs NUSANTARA-ORG)")
    org2_op_tok, _ = login("operator@nusantara.lumbungplus.id")
    org2_sa_tok, _ = login("superadmin@nusantara.lumbungplus.id")

    if uploaded_key:
        q = urllib.parse.urlencode({"key": uploaded_key})
        st, _, _ = req("GET", f"/api/reports/presign-download?{q}", token=org2_op_tok)
        check("Presign-download file Org 1 oleh Org 2 ditolak (403)", st == 403, f"HTTP {st}")

    q_trav = urllib.parse.urlencode({"key": "../../.env"})
    st, _, _ = req("GET", f"/api/reports/presign-download?{q_trav}", token=op_tok)
    check("Path traversal (../) pada presign-download ditolak (403)", st == 403, f"HTTP {st}")

    if rep_id:
        st, _, _ = req("PATCH", f"/api/reports/{rep_id}/verify", token=org2_sa_tok, body={"decision": "VALIDATED"})
        check("Super Admin Org 2 ditolak memverifikasi laporan Org 1 (404)", st == 404, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 9: AUDIT IDOR, UNIT-SCOPE & CAMPAIGN GUARDS
    # ------------------------------------------------------------------
    section("BLOK 9: Audit IDOR, Pembatasan Unit & Relasi Campaign")
    sa_tok, _ = login("superadmin@demo.lumbungplus.id")
    st, _, all_units_body = req("GET", "/api/admin/units", token=sa_tok)
    jateng_unit = next((u for u in all_units_body.get("data", []) if u["code"] == "UNIT-JATENG"), None)

    st, _, op_res = req("GET", "/api/ops/resources", token=op_tok)
    op_res_units = [r.get("unit", {}).get("code") for r in op_res.get("data", []) if r.get("unit")]
    check("OPERATOR (OWN) tidak melihat stok logistik UNIT-JATENG", st == 200 and "UNIT-JATENG" not in op_res_units, f"units={op_res_units}")

    if camp_id:
        st, _, _ = req("PATCH", f"/api/campaigns/{camp_id}", token=koor_tok, body={"name": "Bypass Kampanye"})
        check("KOORDINATOR_WILAYAH ditolak mengubah kampanye induk (403)", st == 403, f"HTTP {st}")

        if jateng_unit:
            st, _, _ = req("POST", f"/api/campaigns/{camp_id}/targets", token=koor_tok, body={
                "unitId": jateng_unit["id"],
                "level": "UNIT",
                "metricName": "Uji IDOR Target",
                "targetValue": 100,
            })
            check("KOORDINATOR_WILAYAH Jabar ditolak menambah target di UNIT-JATENG (403)", st == 403, f"HTTP {st}")

            st, _, act_jateng = req("POST", f"/api/campaigns/{camp_id}/activities", token=mgr_tok, body={
                "unitId": jateng_unit["id"],
                "title": "Aktivitas Jateng (Uji IDOR)",
                "scheduledAt": "2026-12-30T09:00:00.000Z",
                "status": "APPROVED",
            })
            jateng_act_id = act_jateng.get("data", {}).get("id")
            if jateng_act_id:
                st, _, _ = req("POST", f"/api/campaigns/activities/{jateng_act_id}/check-in", token=op_tok, body={"summary": "IDOR check-in"})
                check("OPERATOR Bandung ditolak check-in aktivitas UNIT-JATENG (403)", st == 403, f"HTTP {st}")

    st, _, _ = req("POST", "/api/communications", token=koor_tok, body={
        "title": "Broadcast Ilegal",
        "message": "Uji broadcast lintas wilayah tanpa targetUnitId",
        "targetUnitId": None,
    })
    check("KOORDINATOR_WILAYAH ditolak mengirim broadcast global tanpa unitId (403)", st == 403, f"HTTP {st}")

    # ------------------------------------------------------------------
    # BLOK 10: 13 ROLE INTI, ROLE = TINDAKAN, UNIT = CAKUPAN DATA
    # ------------------------------------------------------------------
    section("BLOK 10: 13 Role Inti, Role Lama Terhapus & Cakupan Berdasarkan Unit")
    LEGACY = {"ADMINISTRATOR", "FINANCE_MAKER", "BENDAHARA_UNIT", "SEKRETARIS_UNIT", "UNIT_COORDINATOR",
              "PIC_LOGISTIK", "ME_OFFICER", "DATA_VERIFIER", "DATA_ENTRY"}
    st, _, all_roles = req("GET", "/api/admin/roles", token=sa_tok)
    role_codes = {r["code"] for r in all_roles.get("data", [])}
    check("Org memiliki tepat 13 role inti (tanpa duplikat)", st == 200 and len(role_codes) == 13, f"jumlah={len(role_codes)}")
    check("Seluruh role lama sudah digabung/terhapus", not (role_codes & LEGACY), f"sisa_legacy={sorted(role_codes & LEGACY)}")

    role_by_code = {r["code"]: r for r in all_roles.get("data", [])}
    jabar_id = jabar_unit["id"] if jabar_unit else None
    if jabar_id and "CAMPAIGN_DIRECTOR" in role_by_code:
        st, _, _ = req("POST", "/api/admin/users", token=adminwil_tok, body={
            "email": "naik-pusat@demo.lumbungplus.id", "password": PASSWORD, "fullName": "Uji Role Pusat",
            "roleId": role_by_code["CAMPAIGN_DIRECTOR"]["id"], "unitId": jabar_id,
        })
        check("ADMIN_WILAYAH ditolak memberi role tingkat Pusat (CAMPAIGN_DIRECTOR) (403)", st == 403, f"HTTP {st}")

    if jateng_unit and "OPERATOR" in role_by_code:
        st, _, _ = req("POST", "/api/admin/users", token=adminwil_tok, body={
            "email": "luar-wilayah@demo.lumbungplus.id", "password": PASSWORD, "fullName": "Uji Luar Wilayah",
            "roleId": role_by_code["OPERATOR"]["id"], "unitId": jateng_unit["id"],
        })
        check("ADMIN_WILAYAH Jabar ditolak menempatkan user ke UNIT-JATENG (403)", st == 403, f"HTTP {st}")

    # Role SAMA, cakupan BEDA: Sekretaris Jabar vs Sekretaris Bandung
    sek_jabar_tok, _ = login("sekretariswilayah@demo.lumbungplus.id")
    sek_bdg_tok, _ = login("sekretarisunit@demo.lumbungplus.id")
    st1, _, u_jabar = req("GET", "/api/admin/units", token=sek_jabar_tok)
    st2, _, u_bdg = req("GET", "/api/admin/units", token=sek_bdg_tok)
    codes_jabar = {u["code"] for u in u_jabar.get("data", [])}
    codes_bdg = {u["code"] for u in u_bdg.get("data", [])}
    check("Sekretaris di Jabar mencakup Jabar+Bandung, tidak Jateng", st1 == 200 and {"UNIT-JABAR", "UNIT-BANDUNG"} <= codes_jabar and "UNIT-JATENG" not in codes_jabar, f"units={sorted(codes_jabar)}")
    check("Sekretaris di Bandung (role sama) hanya mencakup Bandung", st2 == 200 and codes_bdg == {"UNIT-BANDUNG"}, f"units={sorted(codes_bdg)}")

    # ------------------------------------------------------------------
    # RINGKASAN AKHIR
    # ------------------------------------------------------------------
    print("\n" + "#" * 72)
    print(f"  HASIL AKHIR MASTER SUITE V3: {STATS['pass']} PASS | {STATS['fail']} FAIL")
    print("#" * 72)
    sys.exit(0 if STATS["fail"] == 0 else 1)


if __name__ == "__main__":
    main()
