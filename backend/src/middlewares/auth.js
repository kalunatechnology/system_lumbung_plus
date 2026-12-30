const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { runWithTenantContext } = require('../config/tenantContext');
const { AppError } = require('../utils/errors');
const { verifyDpopProof } = require('../utils/dpop');

const SCOPE_RANK = { ORG: 4, UNIT_TREE: 3, UNIT: 2, OWN: 1 };

function pickWidestScope(scopes) {
  let best = 'OWN';
  let bestRank = 0;
  for (const s of scopes) {
    const rank = SCOPE_RANK[s] || 0;
    if (rank > bestRank) {
      bestRank = rank;
      best = s;
    }
  }
  return best;
}

/**
 * Verifikasi JWT, validasi expiry & impersonation, lalu resolve multi-role, unit-tree & PII access.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || req.headers['x-authorization'];
    if (!authHeader || (!authHeader.startsWith('Bearer ') && !authHeader.startsWith('DPoP '))) {
      throw new AppError('Token autentikasi tidak ditemukan', 401);
    }

    const isDpopScheme = authHeader.startsWith('DPoP ');
    const token = authHeader.slice(isDpopScheme ? 5 : 7).trim();
    const decoded = jwt.verify(token, env.jwtSecret);

    // Enforcement Token Terikat Perangkat (DPoP RFC 9449)
    const boundJkt = decoded.cnf?.jkt || null;
    if (boundJkt) {
      if (!isDpopScheme) {
        throw new AppError(
          'Token ini terikat perangkat (DPoP) dan tidak boleh digunakan sebagai Bearer token biasa',
          401
        );
      }
      verifyDpopProof(req.headers.dpop, {
        method: req.method,
        urlPath: req.originalUrl,
        accessToken: token,
        expectedJkt: boundJkt,
      });
    } else if (isDpopScheme) {
      throw new AppError('Skema DPoP membutuhkan token yang terikat kunci (cnf.jkt)', 401);
    } else if (env.dpopRequired) {
      throw new AppError('Server mewajibkan autentikasi Token Terikat Perangkat (DPoP)', 401);
    }

    let impersonatorId = null;
    let impersonationSessionId = null;

    if (decoded.impersonationSessionId) {
      const session = await prisma.impersonationSession.findUnique({
        where: { id: decoded.impersonationSessionId },
      });
      if (!session || session.endedAt !== null || session.expiresAt <= new Date()) {
        throw new AppError('Sesi impersonation tidak valid atau sudah berakhir', 401);
      }
      impersonatorId = session.platformUserId;
      impersonationSessionId = session.id;
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        organization: true,
        userRoles: {
          include: { role: true },
        },
        userUnitScopes: {
          include: { unit: true, role: true },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new AppError('Akun tidak ditemukan atau tidak aktif', 401);
    }

    if (user.expiresAt && user.expiresAt <= new Date()) {
      throw new AppError('Masa berlaku akun Anda telah berakhir', 401);
    }

    if (user.platformRole === 'NONE' && user.organization?.status === 'SUSPENDED') {
      throw new AppError('Organisasi Anda sedang dinonaktifkan (SUSPENDED)', 403);
    }

    const now = new Date();
    const validUserRoles = (user.userRoles || []).filter(
      (ur) => !ur.expiresAt || ur.expiresAt > now
    );

    const requestedRoleId =
      req.headers['x-active-role-id'] || decoded.activeRoleId || null;

    // Single Active Context: jika tidak diminta eksplisit, kunci ke role utama (isPrimary) atau role pertama
    const defaultRoleEntry =
      validUserRoles.find((ur) => ur.isPrimary) || validUserRoles[0] || null;
    const effectiveRoleId = requestedRoleId || defaultRoleEntry?.roleId || null;

    const activeUserRoles = effectiveRoleId
      ? validUserRoles.filter((ur) => ur.roleId === effectiveRoleId)
      : [];

    if (requestedRoleId && activeUserRoles.length === 0) {
      throw new AppError('Role aktif yang diminta tidak dimiliki oleh user ini', 403);
    }

    const permissionSet = new Set();
    const scopesToEvaluate = [];
    let allowPii = false;

    for (const ur of activeUserRoles) {
      const perms = Array.isArray(ur.role?.permissions) ? ur.role.permissions : [];
      for (const p of perms) permissionSet.add(p);
      scopesToEvaluate.push(ur.scopeOverride || ur.role?.scopeLevel || 'OWN');
      if (ur.role?.allowPii) allowPii = true;
    }

    const effectiveScopeLevel =
      activeUserRoles.length > 0 ? pickWidestScope(scopesToEvaluate) : 'OWN';

    // Hitung allowedUnitIds dari userUnitScopes + materialized path
    const requestedUnitId = decoded.activeUnitId || null;
    const relevantScopes = (user.userUnitScopes || []).filter((us) => {
      if (requestedUnitId && us.unitId !== requestedUnitId) return false;
      if (effectiveRoleId && us.roleId && us.roleId !== effectiveRoleId) return false;
      return true;
    });

    const allowedUnitSet = new Set();
    if (user.organizationId && relevantScopes.length > 0) {
      const treePrefixes = [];
      for (const us of relevantScopes) {
        if (us.unit?.id) allowedUnitSet.add(us.unit.id);
        if (
          (us.includeChildren || effectiveScopeLevel === 'UNIT_TREE') &&
          us.unit?.path
        ) {
          treePrefixes.push(us.unit.path);
        }
      }

      if (treePrefixes.length > 0) {
        const orgUnits = await prisma.orgUnit.findMany({
          where: { organizationId: user.organizationId },
          select: { id: true, path: true },
        });
        for (const u of orgUnits) {
          if (treePrefixes.some((prefix) => u.path.startsWith(prefix))) {
            allowedUnitSet.add(u.id);
          }
        }
      }
    }

    const primaryRole =
      activeUserRoles.find((ur) => ur.isPrimary)?.role || activeUserRoles[0]?.role || null;
    const primaryUnit =
      relevantScopes.find((us) => us.isPrimary)?.unit || relevantScopes[0]?.unit || null;

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      platformRole: user.platformRole,
      isPlatformOwner: user.platformRole === 'PLATFORM_OWNER',
      organizationId: user.organizationId,
      roleId: primaryRole?.id || null,
      activeRoleId: effectiveRoleId,
      roleCode:
        primaryRole?.code ||
        (user.platformRole !== 'NONE' ? user.platformRole : null),
      unitId: primaryUnit?.id || null,
      roles: validUserRoles.map((ur) => ({
        id: ur.role.id,
        code: ur.role.code,
        name: ur.role.name,
        scopeLevel: ur.scopeOverride || ur.role.scopeLevel,
        allowPii: ur.role.allowPii,
        isExternal: ur.role.isExternal,
        isPrimary: ur.isPrimary,
      })),
      unitScopes: (user.userUnitScopes || []).map((us) => ({
        unitId: us.unitId,
        unitCode: us.unit?.code,
        unitName: us.unit?.name,
        unitPath: us.unit?.path,
        roleId: us.roleId,
        includeChildren: us.includeChildren,
        isPrimary: us.isPrimary,
      })),
      permissions: Array.from(permissionSet),
      effectiveScopeLevel,
      allowedUnitIds: Array.from(allowedUnitSet),
      allowPii,
      dpopJkt: boundJkt,
      dpopBound: Boolean(boundJkt),
      impersonatorId,
      impersonationSessionId,
    };

    return runWithTenantContext(
      {
        organizationId: req.user.organizationId,
        platformRole: req.user.platformRole,
        impersonatorId,
        impersonationSessionId,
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

function requirePlatformRoles(...allowedPlatformRoles) {
  return (req, res, next) => {
    if (
      !req.user?.platformRole ||
      req.user.platformRole === 'NONE' ||
      !allowedPlatformRoles.includes(req.user.platformRole)
    ) {
      return next(new AppError('Akses ditolak: role platform tidak mencukupi', 403));
    }
    return next();
  };
}

const requirePlatformOwner = requirePlatformRoles('PLATFORM_OWNER');

function requireTenant(req, res, next) {
  if (!req.user?.organizationId) {
    return next(new AppError('Endpoint ini khusus pengguna tenant (membutuhkan organization_id)', 403));
  }
  return next();
}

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

module.exports = {
  authenticate,
  requirePlatformRoles,
  requirePlatformOwner,
  requireTenant,
  requirePermission,
};
