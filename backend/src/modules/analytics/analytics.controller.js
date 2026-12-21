const { asyncHandler, sendSuccess } = require('../../utils/errors');
const analyticsService = require('./analytics.service');

const dashboard = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDashboardSummary(req.user.organizationId, req.user);
  return sendSuccess(res, data, 'Ringkasan dashboard organisasi');
});

const exportReports = asyncHandler(async (req, res) => {
  const rows = await analyticsService.exportReports(req.user.organizationId, req.user, req.query);
  if (req.query.format === 'csv') {
    const csv = analyticsService.toCsv(rows, req.user.allowPii);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="laporan-evaluasi.csv"');
    return res.status(200).send(csv);
  }
  return sendSuccess(res, rows, 'Ekspor laporan evaluasi');
});

module.exports = { dashboard, exportReports };
