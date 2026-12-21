const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const env = require('../config/env');
const { AppError } = require('../utils/errors');

let s3Client = null;

function getS3Client() {
  if (!s3Client) {
    if (!env.s3.accessKeyId || !env.s3.secretAccessKey) {
      throw new AppError('Konfigurasi S3_ACCESS_KEY_ID / S3_SECRET_ACCESS_KEY belum diisi', 500);
    }
    s3Client = new S3Client({
      region: env.s3.region,
      endpoint: env.s3.endpoint,
      forcePathStyle: env.s3.forcePathStyle,
      credentials: {
        accessKeyId: env.s3.accessKeyId,
        secretAccessKey: env.s3.secretAccessKey,
      },
    });
  }
  return s3Client;
}

function buildMediaKey(organizationId, filename) {
  const safeName = String(filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${organizationId}/media/${Date.now()}-${safeName}`;
}

async function createPresignedUpload({ organizationId, filename, mimeType }) {
  const key = buildMediaKey(organizationId, filename);

  if (env.storageDriver !== 's3') {
    return {
      driver: 'local',
      method: 'POST',
      uploadUrl: `${env.baseUrl}/api/reports/upload`,
      key,
      note: 'Gunakan multipart/form-data field "file" ke uploadUrl saat STORAGE_DRIVER=local',
    };
  }

  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: env.s3.bucket,
    Key: key,
    ContentType: mimeType || 'application/octet-stream',
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: env.s3.signedUrlExpiresIn,
  });

  return {
    driver: 's3',
    method: 'PUT',
    uploadUrl,
    key,
    expiresIn: env.s3.signedUrlExpiresIn,
  };
}

async function createPresignedDownload({ organizationId, key }) {
  const expectedPrefix = `${organizationId}/media/`;
  if (!key || key.includes('..') || key.includes('\\') || !key.startsWith(expectedPrefix)) {
    throw new AppError('Akses media ditolak: key tidak valid atau tidak sesuai organisasi Anda', 403);
  }

  if (env.storageDriver !== 's3') {
    return {
      driver: 'local',
      url: `${env.baseUrl}/uploads/${key}`,
    };
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: env.s3.bucket,
    Key: key,
  });

  const url = await getSignedUrl(client, command, {
    expiresIn: env.s3.signedUrlExpiresIn,
  });

  return {
    driver: 's3',
    url,
    expiresIn: env.s3.signedUrlExpiresIn,
  };
}

module.exports = {
  buildMediaKey,
  createPresignedUpload,
  createPresignedDownload,
};
