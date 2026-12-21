const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.LUMBUNG_API_URL || 'http://127.0.0.1:4000';

async function fetchJson(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('Contract: GET /health memenuhi kontrak status UP', async () => {
  const { status, body } = await fetchJson('/health');
  assert.equal(status, 200);
  assert.equal(body.success, true);
  assert.equal(body.status, 'UP');
});

test('Contract: Login & /api/auth/me mengembalikan struktur V2 untuk Web & Android', async () => {
  const login = await fetchJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'superadmin@demo.lumbungplus.id',
      password: 'Password123!',
    }),
  });
  assert.equal(login.status, 200);
  assert.equal(login.body.success, true);
  assert.equal(typeof login.body.data.token, 'string');

  const token = login.body.data.token;
  const me = await fetchJson('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert.equal(me.status, 200);
  const u = me.body.data;
  assert.ok(u.id);
  assert.ok(u.organizationId);
  assert.equal(typeof u.platformRole, 'string');
  assert.ok(Array.isArray(u.roles));
  assert.ok(Array.isArray(u.unitScopes));
  assert.ok(Array.isArray(u.permissions));
  assert.equal(typeof u.effectiveScopeLevel, 'string');
  assert.equal(typeof u.allowPii, 'boolean');
});

test('Contract: Error response selalu mengikuti { success: false, message }', async () => {
  const res = await fetchJson('/api/auth/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
  assert.equal(typeof res.body.message, 'string');
});
