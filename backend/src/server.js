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
      console.error('[server] Sinkronisasi DB saat boot gagal:', err);
    }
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
