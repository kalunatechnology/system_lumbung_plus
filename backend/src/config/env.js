require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || '';

if (nodeEnv === 'production' && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET wajib diisi minimal 32 karakter saat NODE_ENV=production');
}

const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv,
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jwtSecret: jwtSecret || 'dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  dpopRequired: process.env.DPOP_REQUIRED === 'true',
  storageDriver: (process.env.STORAGE_DRIVER || 'local').toLowerCase(),
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  baseUrl: process.env.BASE_URL || 'http://localhost:4000',
  s3: {
    endpoint: process.env.S3_ENDPOINT || undefined,
    region: process.env.S3_REGION || 'ap-southeast-1',
    bucket: process.env.S3_BUCKET || 'lumbung-plus-media',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    signedUrlExpiresIn: Number(process.env.S3_SIGNED_URL_EXPIRES_IN) || 300,
  },
};

module.exports = env;
