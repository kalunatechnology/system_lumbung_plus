const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/prisma');
const env = require('../../config/env');
const { AppError } = require('../../utils/errors');
const { recordAuditLog } = require('../../utils/audit');

async function login({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      organization: true,
      role: true,
      unit: true,
    },
  });

  if (!user || !user.isActive) {
    throw new AppError('Email atau password salah', 401);
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Email atau password salah', 401);
  }

  if (!user.isPlatformOwner && user.organization?.status === 'SUSPENDED') {
    throw new AppError('Organisasi Anda sedang dinonaktifkan (SUSPENDED)', 403);
  }

  const token = jwt.sign(
    {
      userId: user.id,
      organizationId: user.organizationId,
      roleCode: user.role?.code || (user.isPlatformOwner ? 'PLATFORM_OWNER' : null),
      unitId: user.unitId,
      isPlatformOwner: user.isPlatformOwner,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  await recordAuditLog({
    organizationId: user.organizationId,
    actorId: user.id,
    action: 'LOGIN',
    entityName: 'users',
    entityId: user.id,
  });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      isPlatformOwner: user.isPlatformOwner,
      organization: user.organization,
      role: user.role,
      unit: user.unit,
    },
  };
}

async function getProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      isPlatformOwner: true,
      isActive: true,
      organizationId: true,
      roleId: true,
      unitId: true,
      organization: true,
      role: true,
      unit: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError('User tidak ditemukan', 404);
  }

  return user;
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('User tidak ditemukan', 404);
  }

  const match = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!match) {
    throw new AppError('Password saat ini tidak sesuai', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await recordAuditLog({
    organizationId: user.organizationId,
    actorId: user.id,
    action: 'CHANGE_PASSWORD',
    entityName: 'users',
    entityId: user.id,
  });
}

module.exports = { login, getProfile, changePassword };
