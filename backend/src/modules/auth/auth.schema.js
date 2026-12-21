const { z } = require('zod');

const loginSchema = z.object({
  email: z.string().email('Format email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi'),
  newPassword: z.string().min(6, 'Password baru minimal 6 karakter'),
});

const switchContextSchema = z.object({
  roleId: z.string().uuid().optional(),
  unitId: z.string().uuid().optional(),
});

module.exports = { loginSchema, changePasswordSchema, switchContextSchema };
