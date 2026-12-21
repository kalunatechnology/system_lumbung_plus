"""Helper bersama untuk suite QA Keamanan Backend Lumbung Plus V2."""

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


class SecurityReport:
    def __init__(self, suite_name):
        self.suite_name = suite_name
        self.passed = 0
        self.failed = 0
        self.findings = []

    def check(self, label, condition, detail="", remediation=""):
        if condition:
            self.passed += 1
            print(f"  [PASS] {label} {detail}")
        else:
            self.failed += 1
            print(f"  [FAIL] {label} {detail}")
            if remediation:
                print(f"         -> Saran perbaikan: {remediation}")
            self.findings.append((label, detail, remediation))

    def summary(self):
        print(f"--- Ringkasan {self.suite_name}: {self.passed} PASS, {self.failed} FAIL ---")
        return self.passed, self.failed, self.findings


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
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, json.loads(raw), resp_headers
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        resp_headers = {k.lower(): v for k, v in err.headers.items()}
        try:
            parsed = json.loads(raw)
        except json.JSONDecodeError:
            parsed = {"raw": raw}
        return err.code, parsed, resp_headers


def upload_multipart(path, field_name, filename, file_bytes, mime_type, token):
    url = f"{BASE_URL}{path}"
    boundary = f"----LumbungSecBoundary{uuid.uuid4().hex}"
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


_TOKEN_CACHE = {}


def login_as(email, password="Password123!"):
    cache_key = f"{email}:{password}"
    if cache_key in _TOKEN_CACHE:
        return _TOKEN_CACHE[cache_key]
    status, res, _ = api_request("POST", "/api/auth/login", {"email": email, "password": password})
    if status != 200 or not res.get("success"):
        raise RuntimeError(f"Login gagal untuk {email}: HTTP {status} {res}")
    pair = (res["data"]["token"], res["data"]["user"])
    _TOKEN_CACHE[cache_key] = pair
    return pair
