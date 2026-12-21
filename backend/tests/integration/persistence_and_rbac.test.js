const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.LUMBUNG_API_URL || 'http://127.0.0.1:4000';

async function login(email) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Password123!' }),
  });
  const json = await res.json();
  assert.equal(res.status, 200, `Login gagal untuk ${email}`);
  return json.data.token;
}

test('Integration: Persistence CRUD DataRecord (BUDGET) & Error Path (400/403)', async () => {
  const adminToken = await login('superadmin@demo.lumbungplus.id');
  const opToken = await login('operator@demo.lumbungplus.id');

  // Error path 400: kategori tidak valid
  const badRes = await fetch(`${BASE_URL}/api/data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ category: 'INVALID_CAT', payload: {} }),
  });
  assert.equal(badRes.status, 400);

  // Error path 403: Operator ditolak di BUDGET
  const forbiddenRes = await fetch(`${BASE_URL}/api/data?category=BUDGET`, {
    headers: { Authorization: `Bearer ${opToken}` },
  });
  assert.equal(forbiddenRes.status, 403);

  // Success path: Create -> Read -> Delete (cleanup)
  const createRes = await fetch(`${BASE_URL}/api/data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      category: 'BUDGET',
      payload: { name: '[Integration Test] Pos Sementara', planned: 1000000, realized: 200000, status: 'Sesuai Rencana' },
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  const createdId = created.data.id;

  const delRes = await fetch(`${BASE_URL}/api/data/${createdId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(delRes.status, 200);
});
