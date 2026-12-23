require('dotenv').config();
const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const prisma = require('../src/config/prisma');
const { runSeed } = require('../prisma/seed');

const BACKEND_ROOT = path.resolve(__dirname, '..');
const LOCAL_DUMP_PATH = path.resolve(__dirname, '../prisma/local_dump.sql');

async function printDatabaseSummary() {
  const [
    orgs,
    unitCount,
    roleCount,
    userCount,
    campaignCount,
    taskCount,
    eventCount,
    resourceCount,
    reportCount,
    budgetCount,
    residentCount,
    commCount,
  ] = await Promise.all([
    prisma.organization.findMany({
      select: { code: true, name: true, status: true, _count: { select: { users: true, orgUnits: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.orgUnit.count(),
    prisma.role.count(),
    prisma.user.count(),
    prisma.campaign.count(),
    prisma.task.count(),
    prisma.event.count(),
    prisma.resource.count(),
    prisma.fieldReport.count(),
    prisma.dataRecord.count({ where: { category: 'BUDGET' } }),
    prisma.dataRecord.count({ where: { category: 'RESIDENT' } }),
    prisma.communication.count(),
  ]);

  console.log('\n============================================================');
  console.log('  RINGKASAN ISI DATABASE — LUMBUNG PLUS');
  console.log('============================================================');
  console.log(`  Organisasi     : ${orgs.length}`);
  for (const o of orgs) {
    console.log(`    - ${o.code} (${o.name}) [${o.status}] -> ${o._count.users} user, ${o._count.orgUnits} unit`);
  }
  console.log(`  Total Unit     : ${unitCount}`);
  console.log(`  Total Role     : ${roleCount}`);
  console.log(`  Total User     : ${userCount}`);
  console.log(`  Kampanye V3    : ${campaignCount}`);
  console.log(`  Tugas (Tasks)  : ${taskCount}`);
  console.log(`  Agenda (Events): ${eventCount}`);
  console.log(`  Aset Logistik  : ${resourceCount}`);
  console.log(`  Laporan Lap.   : ${reportCount}`);
  console.log(`  Pos Anggaran   : ${budgetCount}`);
  console.log(`  Data Warga PII : ${residentCount}`);
  console.log(`  Komunikasi     : ${commCount}`);
  console.log('============================================================\n');
}

function splitSqlStatements(sqlText) {
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let escaped = false;

  for (let i = 0; i < sqlText.length; i += 1) {
    const ch = sqlText[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      current += ch;
      escaped = true;
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }
    if (ch === ';' && !inSingle && !inDouble) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }
    current += ch;
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function importLocalDumpIfNeeded() {
  if (!fs.existsSync(LOCAL_DUMP_PATH)) {
    return false;
  }

  const existingOrgCount = await prisma.organization.count();
  if (existingOrgCount > 0) {
    console.log('[deploy-db] Database sudah terisi -> melewati impor local_dump.sql agar data tidak tertimpa.');
    return false;
  }

  const rawSql = fs.readFileSync(LOCAL_DUMP_PATH, 'utf8');
  const cleanSql = rawSql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  const statements = splitSqlStatements(cleanSql);
  if (statements.length === 0) return false;

  console.log(`[deploy-db] Database kosong & prisma/local_dump.sql ditemukan (${statements.length} statement) -> mengimpor data lokal...`);
  for (const stmt of statements) {
    await prisma.$executeRawUnsafe(stmt);
  }
  console.log('[deploy-db] Impor prisma/local_dump.sql berhasil.');
  return true;
}

async function deployDb({ inspectOnly = false } = {}) {
  const status = {
    startedAt: new Date().toISOString(),
    nodeEnv: process.env.NODE_ENV || 'development',
    hasDatabaseUrl: Boolean(process.env.DATABASE_URL),
    stage: 'init',
    ok: false,
    importedDump: false,
    error: null,
  };
  global.__lumbungDbStatus = status;

  if (!process.env.DATABASE_URL) {
    status.stage = 'env-check';
    status.error = 'DATABASE_URL belum disetel di environment.';
    throw new Error(status.error);
  }

  if (!inspectOnly) {
    status.stage = 'prisma-db-push';
    console.log('[deploy-db] 1/3 Menyinkronkan schema Prisma ke MySQL (db push)...');
    const prismaCliPath = require.resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCliPath, 'db', 'push', '--skip-generate'], {
      cwd: BACKEND_ROOT,
      stdio: 'inherit',
    });

    status.stage = 'seed-or-import';
    const imported = await importLocalDumpIfNeeded();
    status.importedDump = imported;
    if (!imported) {
      console.log('[deploy-db] 2/3 Menjalankan seeder idempoten (prisma/seed.js)...');
      await runSeed();
    } else {
      console.log('[deploy-db] 2/3 Data lokal telah dimigrasikan dari local_dump.sql.');
    }
  }

  status.stage = 'inspect';
  console.log('[deploy-db] 3/3 Memeriksa isi database saat ini...');
  await printDatabaseSummary();
  status.stage = 'done';
  status.ok = true;
  status.finishedAt = new Date().toISOString();
}

if (require.main === module) {
  const inspectOnly = process.argv.includes('--inspect-only');
  deployDb({ inspectOnly })
    .catch((err) => {
      console.error('[deploy-db] Gagal:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { deployDb, printDatabaseSummary };
