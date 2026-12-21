const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildScopeFilter,
  assertUnitAccess,
  maskPiiRecord,
} = require('../../src/utils/accessControl');
const { toCsv } = require('../../src/modules/analytics/analytics.service');

test('Unit: buildScopeFilter mengembalikan filter sesuai ScopeLevel', () => {
  assert.deepEqual(
    buildScopeFilter({ id: 'u1', effectiveScopeLevel: 'ORG', allowedUnitIds: [] }),
    {}
  );

  assert.deepEqual(
    buildScopeFilter({ id: 'u1', effectiveScopeLevel: 'UNIT_TREE', allowedUnitIds: ['unit-a', 'unit-b'] }),
    { unitId: { in: ['unit-a', 'unit-b'] } }
  );

  assert.deepEqual(
    buildScopeFilter({ id: 'u1', effectiveScopeLevel: 'OWN', allowedUnitIds: [] }, { ownerField: 'assigneeId' }),
    { assigneeId: 'u1' }
  );
});

test('Unit: assertUnitAccess melempar 403 untuk unit di luar cakupan', () => {
  const user = { effectiveScopeLevel: 'UNIT_TREE', allowedUnitIds: ['unit-jabar'] };
  assert.doesNotThrow(() => assertUnitAccess(user, 'unit-jabar'));
  assert.throws(
    () => assertUnitAccess(user, 'unit-jateng'),
    (err) => err.statusCode === 403
  );
});

test('Unit: maskPiiRecord menyamarkan PII saat allowPii=false', () => {
  const record = {
    id: 'r1',
    containsPii: true,
    payload: {
      nik: '3201012345670004',
      noHp: '081234567890',
      address: 'Jl. Merdeka No 1',
      domicile: 'Coblong, Kota Bandung',
    },
  };

  const masked = maskPiiRecord(record, false);
  assert.notEqual(masked.payload.nik, record.payload.nik);
  assert.ok(masked.payload.nik.endsWith('0004'));
  assert.equal(masked.payload.address, '[TERMASKING - PII]');
  assert.ok(masked.payload.domicile.startsWith('***,'));

  const unmasked = maskPiiRecord(record, true);
  assert.equal(unmasked.payload.nik, '3201012345670004');
});

test('Unit: toCsv menyembunyikan email saat allowPii=false', () => {
  const sample = [
    {
      id: 'rep-1',
      status: 'VALIDATED',
      unit: { name: 'Jawa Barat' },
      author: { fullName: 'Fajar', email: 'operator@demo.lumbungplus.id' },
      verifier: { fullName: 'Nadia', email: 'koordinator@demo.lumbungplus.id' },
      event: { title: 'Distribusi' },
      summary: 'Selesai',
      verifiedAt: new Date('2026-12-17T00:00:00Z'),
      createdAt: new Date('2026-12-17T00:00:00Z'),
    },
  ];

  const csvNoPii = toCsv(sample, false);
  assert.ok(!csvNoPii.includes('operator@demo.lumbungplus.id'));
  assert.ok(csvNoPii.includes('Fajar'));

  const csvWithPii = toCsv(sample, true);
  assert.ok(csvWithPii.includes('operator@demo.lumbungplus.id'));
});
