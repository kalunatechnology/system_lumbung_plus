const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { deployDb } = require('../scripts/deploy-db');

let server;

async function startServer() {
  if (env.nodeEnv === 'production' || process.env.AUTO_DEPLOY_DB === 'true') {
    try {
      await deployDb({ inspectOnly: false });
    } catch (err) {
      global.__lumbungDbStatus = {
        ...(global.__lumbungDbStatus || {}),
        ok: false,
        error: err?.message || String(err),
      };
      console.error('[server] Sinkronisasi DB saat boot gagal:', err);
    }
  } else {
    global.__lumbungDbStatus = {
      ok: null,
      skipped: true,
      nodeEnv: env.nodeEnv,
      reason: 'AUTO_DEPLOY_DB hanya aktif saat NODE_ENV=production atau AUTO_DEPLOY_DB=true',
    };
  }

  server = app.listen(env.port, () => {
    console.log(`Lumbung Plus Backend berjalan di http://localhost:${env.port}`);
  });
}

async function shutdown(signal) {
  console.log(`\nMenerima ${signal}, menutup server...`);
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
