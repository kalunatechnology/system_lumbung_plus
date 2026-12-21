"""Helper bersama untuk skenario uji klien Android/API Lumbung Plus V2."""

import json
import os
import uuid
import urllib.error
import urllib.request

BASE_URL = os.environ.get("LUMBUNG_API_URL", "http://127.0.0.1:4000")

TINY_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
    b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


def api_request(method, path, body=None, token=None, extra_headers=None):
    url = f"{BASE_URL}{path}"
    headers = {"Accept": "application/json"}
    data = None

    if token:
        headers["Authorization"] = f"Bearer {token}"
    if extra_headers:
        headers.update(extra_headers)
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")

    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw)
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = {"raw": raw}
        return err.code, parsed


def upload_multipart(path, field_name, filename, file_bytes, mime_type, token):
    url = f"{BASE_URL}{path}"
    boundary = f"----LumbungAndroidBoundary{uuid.uuid4().hex}"
    body = b"".join(
        [
            f"--{boundary}\r\n".encode("utf-8"),
            (
                f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'
                f"Content-Type: {mime_type}\r\n\r\n"
            ).encode("utf-8"),
            file_bytes,
            f"\r\n--{boundary}--\r\n".encode("utf-8"),
        ]
    )
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
        "Content-Length": str(len(body)),
    }
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        return err.code, json.loads(err.read().decode("utf-8"))


def login_as(email, password="Password123!"):
    status, res = api_request("POST", "/api/auth/login", {"email": email, "password": password})
    if status != 200 or not res.get("success"):
        raise RuntimeError(f"Login gagal untuk {email}: {status} {res}")
    token = res["data"]["token"]
    user = res["data"]["user"]
    org_code = user.get("organization", {}).get("code") if user.get("organization") else "GLOBAL"
    role_code = user.get("role", {}).get("code") if user.get("role") else user.get("platformRole")
    print(f"[LOGIN] {user['fullName']} ({email}) | Org={org_code} | Role={role_code} | Scope={user.get('effectiveScopeLevel')}")
    return token, user


def log_result(label, status, expected, detail=""):
    ok = status in expected if isinstance(expected, (list, tuple, set)) else status == expected
    mark = "PASS" if ok else "FAIL"
    print(f"[{mark}] {label} -> HTTP {status} (expected {expected}) {detail}")
