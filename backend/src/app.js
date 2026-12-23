const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const platformRoutes = require('./modules/platform/platform.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const dataRoutes = require('./modules/data/data.routes');
const opsRoutes = require('./modules/ops/ops.routes');
const reportsRoutes = require('./modules/reports/reports.routes');
const communicationsRoutes = require('./modules/communications/communications.routes');
const analyticsRoutes = require('./modules/analytics/analytics.routes');
const campaignsRoutes = require('./modules/campaigns/campaigns.routes');
const notificationsRoutes = require('./modules/notifications/notifications.routes');
const budgetsRoutes = require('./modules/budgets/budgets.routes');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',') }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Static media uploads hanya aktif di development (production wajib S3 private + Signed URL)
if (env.nodeEnv !== 'production' && env.storageDriver === 'local') {
  app.use('/uploads', express.static(path.join(process.cwd(), env.uploadDir)));
}

app.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'lumbung-plus-backend',
    status: 'UP',
    nodeEnv: env.nodeEnv,
    dbStatus: global.__lumbungDbStatus || null,
  });
});

// Routes sesuai rancangan C4, Use Case, & UI Flow
app.use('/api/auth', authRoutes);
app.use('/api/platform', platformRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/ops', opsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/communications', communicationsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/campaigns', campaignsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/budgets', budgetsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
