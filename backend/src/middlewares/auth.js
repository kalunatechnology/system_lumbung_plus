const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { runWithTenantContext } = require('../config/tenantContext');
const { AppError } = require('../utils/errors');

/**
 * Verifikasi JWT dan memuat konteks user + isolasi tenant (organizationId).
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Token autentikasi tidak ditemukan', 401);
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.jwtSecret);

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        role: true,
        organization: true,
        unit: true,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError('Akun tidak ditemukan atau tidak aktif', 401);
    }

    if (!user.isPlatformOwner && user.organization?.status === 'SUSPENDED') {
      throw new AppError('Organisasi Anda sedang dinonaktifkan (SUSPENDED)', 403);
    }

    const permissions = Array.isArray(user.role?.permissions) ? user.role.permissions : [];

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isPlatformOwner: user.isPlatformOwner,
      organizationId: user.organizationId,
      unitId: user.unitId,
      roleId: user.roleId,
      roleCode: user.role?.code || null,
      permissions,
    };

    return runWithTenantContext(
      {
        organizationId: req.user.organizationId,
        isPlatformOwner: req.user.isPlatformOwner,
      },
      () => next()
    );
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError('Token tidak valid atau sudah kedaluwarsa', 401));
    }
    return next(err);
  }
}

/**
 * Khusus Platform Owner (lintas tenant / /platform/*).
 */
function requirePlatformOwner(req, res, next) {
  if (!req.user?.isPlatformOwner) {
    return next(new AppError('Akses ditolak: khusus Platform Owner', 403));
  }
  return next();
}

/**
 * Memastikan request terikat ke satu tenant (organization_id).
 */
function requireTenant(req, res, next) {
  if (req.user?.isPlatformOwner && !req.user?.organizationId) {
    return next(new AppError('Endpoint ini khusus pengguna tenant (membutuhkan organization_id)', 403));
  }
  if (!req.user?.organizationId) {
    return next(new AppError('Konteks organisasi (tenant) tidak ditemukan', 403));
  }
  return next();
}

/**
 * Cek izin RBAC berbasis permission string atau wildcard '*'.
 */
function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    const perms = req.user?.permissions || [];
    if (perms.includes('*')) {
      return next();
    }
    const allowed = requiredPermissions.some((p) => perms.includes(p));
    if (!allowed) {
      return next(new AppError('Anda tidak memiliki izin untuk melakukan aksi ini', 403));
    }
    return next();
  };
}

/**
 * Cek role code secara eksplisit.
 */
function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user?.roleCode || !allowedRoles.includes(req.user.roleCode)) {
      return next(new AppError('Role Anda tidak diizinkan mengakses resource ini', 403));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  requirePlatformOwner,
  requireTenant,
  requirePermission,
  requireRoles,
};
