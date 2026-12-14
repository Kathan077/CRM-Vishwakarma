import { z } from 'zod';

export const loginSchema = z.object({
  loginId: z.string().trim().min(2, 'Login ID is required'),
  password: z.string().min(4, 'Password is required'),
  clientMode: z.enum(['web', 'mobile-readonly']).optional().default('web')
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10, 'Refresh token is required')
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters')
});

