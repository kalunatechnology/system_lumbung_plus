const { AppError } = require('../utils/errors');

/**
 * Middleware validasi body/query/params menggunakan Zod schema.
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Validasi input gagal', 400, details));
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = validate;
