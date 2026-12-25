import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { authService } from '../services/auth.service';
import { validate } from '../middlewares/validate';
import { authLimiter } from '../middlewares/rateLimit';
import { authJwt } from '../middlewares/authJwt';

const router = Router();

const REFRESH_COOKIE = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'strict' as const,
  maxAge: env.jwt.refreshTTLDays * 24 * 60 * 60 * 1000,
  path: '/api/v1/auth',
};

const emailCodePattern = new RegExp(`^[0-9]{${env.auth.emailCodeLength}}$`);
const emailCodeMessage = `Kode harus ${env.auth.emailCodeLength} digit`;
const passwordMinMessage = `Password minimal ${env.auth.passwordMinLength} karakter`;

// Schemas
const registerSchema = z.object({
  name: z.string().min(1, 'Kolom ini wajib diisi').max(100),
  email: z.string().min(1, 'Kolom ini wajib diisi').email('Format email tidak valid'),
  password: z
    .string()
    .min(1, 'Kolom ini wajib diisi')
    .min(env.auth.passwordMinLength, passwordMinMessage)
    .regex(/[a-zA-Z]/, 'Password wajib mengandung huruf')
    .regex(/[0-9]/, 'Password wajib mengandung angka'),
  confirmPassword: z.string().min(1, 'Kolom ini wajib diisi'),
  consent: z.literal(true, { errorMap: () => ({ message: 'Kolom ini wajib diisi' }) }),
}).refine(data => data.password === data.confirmPassword, {
  message: 'Konfirmasi password tidak sama',
  path: ['confirmPassword'],
});

const loginSchema = z.object({
  email: z.string().min(1, 'Kolom ini wajib diisi').email('Format email tidak valid'),
  password: z.string().min(1, 'Kolom ini wajib diisi'),
});

const verifyEmailSchema = z.object({
  email: z.string().min(1, 'Kolom ini wajib diisi').email('Format email tidak valid'),
  code: z.string().regex(emailCodePattern, emailCodeMessage),
});

const verifyResetCodeSchema = z.object({
  email: z.string().min(1, 'Kolom ini wajib diisi').email('Format email tidak valid'),
  code: z.string().regex(emailCodePattern, emailCodeMessage),
});

const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Kolom ini wajib diisi').email('Format email tidak valid'),
});

const resetPasswordSchema = z.object({
  email: z.string().min(1, 'Kolom ini wajib diisi').email('Format email tidak valid'),
  code: z.string().regex(emailCodePattern, emailCodeMessage),
  newPassword: z
    .string()
    .min(1, 'Kolom ini wajib diisi')
    .min(env.auth.passwordMinLength, passwordMinMessage)
    .regex(/[a-zA-Z]/, 'Password wajib mengandung huruf')
    .regex(/[0-9]/, 'Password wajib mengandung angka'),
});

router.post('/register', authLimiter, validate(registerSchema), async (req: Request, res: Response) => {
  try {
    const { name, email, password, consent } = req.body;
    const result = await authService.register(name, email, password, consent);
    res.status(201).json({ data: { message: result.message } });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/verify-email', authLimiter, validate(verifyEmailSchema), async (req: Request, res: Response) => {
  try {
    const result = await authService.verifyEmailCode(
      req.body.email,
      req.body.code,
      req.ip,
      req.headers['user-agent']
    );

    res.cookie('refresh_token', result.refreshToken, REFRESH_COOKIE);
    res.json({
      data: {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        user: result.user,
        message: 'Email berhasil diverifikasi',
      },
    });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/verify-reset-code', authLimiter, validate(verifyResetCodeSchema), async (req: Request, res: Response) => {
  try {
    const result = await authService.verifyResetCode(req.body.email, req.body.code);
    res.json({ data: result });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/resend-verification', authLimiter, validate(forgotPasswordSchema), async (req: Request, res: Response) => {
  try {
    const result = await authService.resendVerification(req.body.email);
    res.json({ data: result });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/login', authLimiter, validate(loginSchema), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login(
      email,
      password,
      req.ip,
      req.headers['user-agent']
    );

    res.cookie('refresh_token', result.refreshToken, REFRESH_COOKIE);

    res.json({
      data: {
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        user: result.user,
      },
    });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      return res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Token tidak ditemukan' },
      });
    }

    const result = await authService.refreshToken(refreshToken, req.ip, req.headers['user-agent']);
    res.cookie('refresh_token', result.refreshToken, REFRESH_COOKIE);
    res.json({ data: { accessToken: result.accessToken } });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/logout', async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (refreshToken) {
      await authService.logout(refreshToken);
    }
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), async (req: Request, res: Response) => {
  try {
    const result = await authService.forgotPassword(req.body.email);
    res.json({ data: result });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama wajib diisi').max(100).optional(),
    timezone: z.string().min(1).max(50).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Tidak ada perubahan' });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Kata sandi saat ini wajib diisi'),
    newPassword: z
      .string()
      .min(env.auth.passwordMinLength, `Kata sandi minimal ${env.auth.passwordMinLength} karakter`)
      .regex(/[a-zA-Z]/, 'Kata sandi wajib mengandung huruf')
      .regex(/[0-9]/, 'Kata sandi wajib mengandung angka'),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'Kata sandi baru harus berbeda dari yang lama',
    path: ['newPassword'],
  });

router.get('/me', authJwt, async (req: Request, res: Response) => {
  try {
    const data = await authService.getProfile(req.user!.id);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.patch('/me', authJwt, validate(updateProfileSchema), async (req: Request, res: Response) => {
  try {
    const data = await authService.updateProfile(req.user!.id, req.body);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.delete('/me', authJwt, async (req: Request, res: Response) => {
  try {
    await authService.deleteAccount(req.user!.id);
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/change-password', authJwt, validate(changePasswordSchema), async (req: Request, res: Response) => {
  try {
    await authService.changePassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword
    );
    res.json({ data: { message: 'Kata sandi berhasil diubah. Silakan masuk kembali.' } });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/reset-password', validate(resetPasswordSchema), async (req: Request, res: Response) => {
  try {
    await authService.resetPassword(req.body.email, req.body.code, req.body.newPassword);
    res.json({ data: { message: 'Password berhasil diubah' } });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

export default router;
