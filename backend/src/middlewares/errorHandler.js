const { AppError } = require('../utils/errors');

function notFoundHandler(req, res, next) {
  next(new AppError(`Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Terjadi kesalahan pada server';
  let details = err.details || undefined;

  // Prisma known request errors
  if (err.code === 'P2002') {
    statusCode = 409;
    message = 'Data duplikat: nilai unik sudah digunakan';
    details = err.meta;
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Data yang diminta tidak ditemukan';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Relasi data tidak valid (foreign key constraint)';
  }

  if (statusCode >= 500) {
    console.error('[ERROR]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
  });
}

module.exports = { notFoundHandler, errorHandler };
