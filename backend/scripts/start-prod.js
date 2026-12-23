const { deployDb } = require('./deploy-db');

async function boot() {
  try {
    await deployDb({ inspectOnly: false });
  } catch (err) {
    console.error('[start-prod] Sinkronisasi/seed database gagal:', err.message);
    process.exit(1);
  }

  // Jalankan server Express setelah database siap & terisi
  require('../src/server');
}

boot();
