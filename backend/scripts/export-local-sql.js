require('dotenv').config();
const fs = require('fs');
const path = require('path');
const prisma = require('../src/config/prisma');

const DUMP_PATH = path.resolve(__dirname, '../prisma/local_dump.sql');

// Urutan tabel dari parent ke child sesuai relasi schema.prisma
const TABLES_IN_ORDER = [
  'subscription_plans',
  'organizations',
  'organization_subscriptions',
  'roles',
  'org_units',
  'users',
  'user_roles',
  'user_unit_scopes',
  'impersonation_sessions',
  'data_records',
  'events',
  'tasks',
  'resources',
  'resource_usages',
  'field_reports',
  'communications',
  'audit_logs',
  'campaigns',
  'campaign_regions',
  'campaign_targets',
  'campaign_activities',
  'field_executions',
  'field_evidences',
  'issue_incidents',
  'approvals',
];

function escapeSqlString(str) {
  return (
    "'" +
    str
      .replace(/\\/g, '\\\\')
      .replace(/\0/g, '\\0')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/'/g, "\\'")
      .replace(/"/g, '\\"')
      .replace(/\x1a/g, '\\Z') +
    "'"
  );
}

function formatSqlDate(dt) {
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const y = dt.getUTCFullYear();
  const m = pad(dt.getUTCMonth() + 1);
  const d = pad(dt.getUTCDate());
  const h = pad(dt.getUTCHours());
  const min = pad(dt.getUTCMinutes());
  const s = pad(dt.getUTCSeconds());
  const ms = pad(dt.getUTCMilliseconds(), 3);
  return `'${y}-${m}-${d} ${h}:${min}:${s}.${ms}'`;
}

function formatSqlValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (val instanceof Date) return formatSqlDate(val);
  if (typeof val === 'bigint') return val.toString();
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (Buffer.isBuffer(val)) return `X'${val.toString('hex')}'`;
  if (typeof val === 'object') return escapeSqlString(JSON.stringify(val));
  return escapeSqlString(String(val));
}

async function exportLocalSql() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL belum disetel di backend/.env');
  }

  const lines = [
    '-- Lumbung Plus Local MySQL Dump (Prisma Export)',
    `-- Generated at: ${new Date().toISOString()}`,
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
  ];

  const stats = [];
  for (const table of TABLES_IN_ORDER) {
    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM \`${table}\``);
    stats.push({ table, count: rows.length });
    if (!Array.isArray(rows) || rows.length === 0) continue;

    const cols = Object.keys(rows[0]);
    const colList = cols.map((c) => `\`${c}\``).join(', ');
    lines.push(`-- Table: ${table} (${rows.length} rows)`);

    const chunkSize = 50;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const valuesSql = chunk
        .map((row) => `(${cols.map((c) => formatSqlValue(row[c])).join(', ')})`)
        .join(',\n  ');
      lines.push(`INSERT IGNORE INTO \`${table}\` (${colList}) VALUES\n  ${valuesSql};`);
    }
    lines.push('');
  }

  lines.push('SET FOREIGN_KEY_CHECKS = 1;');
  lines.push('');

  fs.writeFileSync(DUMP_PATH, lines.join('\n'), 'utf8');

  console.log('\n============================================================');
  console.log('  EKSPOR SQL LOKAL SELESAI -> prisma/local_dump.sql');
  console.log('============================================================');
  for (const s of stats) {
    if (s.count > 0) {
      console.log(`  ${s.table.padEnd(28)} : ${s.count} baris`);
    }
  }
  console.log(`  Total file size              : ${(fs.statSync(DUMP_PATH).size / 1024).toFixed(1)} KB`);
  console.log('============================================================\n');
}

exportLocalSql()
  .catch((err) => {
    console.error('[db:export-sql] Gagal:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
