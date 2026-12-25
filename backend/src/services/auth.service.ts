import argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { env } from '../config/env';
import { generateAccessToken, generateRefreshToken, hashToken } from '../utils/jwt';
import { addDays, addMinutes, isExpired } from '../utils/time';
import { prisma } from '../lib/prisma';
import { emailService } from './email.service';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    name: string;
    email: string;
    isPremium: boolean;
    role: string;
  };
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  async register(name: string, email: string, password: string, consent: boolean): Promise<{ userId: string; message: string }> {
    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      throw Object.assign(new Error('Email sudah terdaftar. Silakan login.'), { code: 'EMAIL_EXISTS', status: 409 });
    }

    const passwordHash = await argon2.hash(password);
    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash,
        consentAt: consent ? new Date() : null,
      },
    });

    // Hapus token verifikasi lama yang belum dipakai.
    await prisma.emailToken.updateMany({
      where: { userId: user.id, type: 'VERIFY', usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = await this.createEmailToken(user.id, 'VERIFY', env.auth.emailCodeTtlMinutes);

    await emailService.sendVerification(user.email, user.name, code);

    return { userId: user.id, message: 'Kode verifikasi dikirim ke email' };
  }

  async verifyEmailCode(email: string, code: string, ip?: string, userAgent?: string): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      throw Object.assign(new Error('Kode tidak valid atau kedaluwarsa'), { code: 'INVALID_TOKEN', status: 400 });
    }

    const emailToken = await prisma.emailToken.findFirst({
      where: { userId: user.id, type: 'VERIFY', usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!emailToken) {
      throw Object.assign(new Error('Kode tidak valid atau kedaluwarsa'), { code: 'INVALID_TOKEN', status: 400 });
    }

    if (emailToken.attempts >= env.auth.emailCodeMaxAttempts) {
      throw Object.assign(new Error('Terlalu banyak percobaan. Minta kode baru.'), { code: 'TOO_MANY_ATTEMPTS', status: 429 });
    }

    if (hashToken(code) !== emailToken.tokenHash) {
      await prisma.emailToken.update({
        where: { id: emailToken.id },
        data: { attempts: emailToken.attempts + 1 },
      });
      throw Object.assign(new Error('Kode salah'), { code: 'INVALID_CODE', status: 400 });
    }

    await prisma.$transaction([
      prisma.emailToken.update({
        where: { id: emailToken.id },
        data: { usedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'EMAIL_VERIFIED',
        ip,
        meta: { userAgent, autoLogin: true },
      },
    });

    return this.createSession(user, ip, userAgent);
  }

  async login(email: string, password: string, ip?: string, userAgent?: string): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    // Generic error - don't reveal if email exists
    if (!user) {
      throw Object.assign(new Error('Email atau password salah'), { code: 'INVALID_CREDENTIALS', status: 401 });
    }

    // Check lockout
    if (user.lockedUntil && !isExpired(user.lockedUntil)) {
      throw Object.assign(
        new Error(
          `Terlalu banyak percobaan, coba lagi dalam ${env.auth.loginLockoutMinutes} menit`
        ),
        { code: 'ACCOUNT_LOCKED', status: 423 }
      );
    }

    // Verify password
    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      const failedCount = user.failedLoginCount + 1;
      const lockedUntil =
        failedCount >= env.auth.loginMaxAttempts
          ? addMinutes(new Date(), env.auth.loginLockoutMinutes)
          : null;
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: failedCount, lockedUntil },
      });
      throw Object.assign(new Error('Email atau password salah'), { code: 'INVALID_CREDENTIALS', status: 401 });
    }

    // Check email verified
    if (!user.emailVerifiedAt) {
      throw Object.assign(new Error('Email belum diverifikasi'), { code: 'EMAIL_NOT_VERIFIED', status: 403 });
    }

    // Reset failed count on success
    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });

    await prisma.auditLog.create({
      data: { userId: user.id, action: 'LOGIN', ip, meta: { userAgent } },
    });

    return this.createSession(user, ip, userAgent);
  }

  /** Membuat sesi login: access token, refresh token (hash disimpan), status premium. */
  private async createSession(
    user: { id: string; name: string; email: string; role: string },
    ip?: string,
    userAgent?: string
  ): Promise<AuthResponse> {
    const accessToken = generateAccessToken(user.id);
    const refreshToken = generateRefreshToken();

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId: randomBytes(16).toString('hex'),
        tokenHash: hashToken(refreshToken),
        expiresAt: addDays(new Date(), env.jwt.refreshTTLDays),
        userAgent,
        ip,
      },
    });

    const activeSubscription = await prisma.subscription.findFirst({
      where: { userId: user.id, status: 'ACTIVE', activeUntil: { gt: new Date() } },
      select: { id: true },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: env.jwt.accessTTL,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        isPremium: Boolean(activeSubscription),
        role: user.role,
      },
    };
  }

  async refreshToken(refreshToken: string, ip?: string, userAgent?: string): Promise<TokenResponse> {
    const tokenHash = hashToken(refreshToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt) {
      throw Object.assign(new Error('Token tidak valid'), { code: 'UNAUTHORIZED', status: 401 });
    }

    if (isExpired(stored.expiresAt)) {
      throw Object.assign(new Error('Token kedaluwarsa'), { code: 'TOKEN_EXPIRED', status: 401 });
    }

    // Rotate: revoke old, create new
    const newRefreshToken = generateRefreshToken();
    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          userId: stored.userId,
          familyId: stored.familyId,
          tokenHash: hashToken(newRefreshToken),
          expiresAt: addDays(new Date(), env.jwt.refreshTTLDays),
          userAgent,
          ip,
        },
      }),
    ]);

    const accessToken = generateAccessToken(stored.userId);
    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { revokedAt: new Date() },
    });
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Always return neutral - anti user enumeration
    if (!user) {
      return { message: 'Jika email terdaftar, kode reset telah dikirim' };
    }

    // Hapus kode reset lama yang belum dipakai.
    await prisma.emailToken.updateMany({
      where: { userId: user.id, type: 'RESET', usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = await this.createEmailToken(user.id, 'RESET', env.auth.emailCodeTtlMinutes);

    await emailService.sendPasswordReset(user.email, user.name, code);

    return { message: 'Jika email terdaftar, kode reset telah dikirim' };
  }

  // Respons selalu netral — anti user enumeration
  async resendVerification(email: string): Promise<{ message: string }> {
    const neutral = { message: 'Jika email terdaftar dan belum terverifikasi, kode verifikasi telah dikirim' };

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user || user.emailVerifiedAt) {
      return neutral;
    }

    // Hapus kode verifikasi lama yang belum dipakai.
    await prisma.emailToken.updateMany({
      where: { userId: user.id, type: 'VERIFY', usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = await this.createEmailToken(user.id, 'VERIFY', env.auth.emailCodeTtlMinutes);

    await emailService.sendVerification(user.email, user.name, code);

    return neutral;
  }

  async verifyResetCode(email: string, code: string): Promise<{ message: string }> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      throw Object.assign(new Error('Kode tidak valid atau kedaluwarsa'), { code: 'INVALID_TOKEN', status: 400 });
    }

    const emailToken = await prisma.emailToken.findFirst({
      where: { userId: user.id, type: 'RESET', usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!emailToken) {
      throw Object.assign(new Error('Kode tidak valid atau kedaluwarsa'), { code: 'INVALID_TOKEN', status: 400 });
    }

    if (emailToken.attempts >= env.auth.emailCodeMaxAttempts) {
      throw Object.assign(new Error('Terlalu banyak percobaan. Minta kode baru.'), { code: 'TOO_MANY_ATTEMPTS', status: 429 });
    }

    if (hashToken(code) !== emailToken.tokenHash) {
      await prisma.emailToken.update({
        where: { id: emailToken.id },
        data: { attempts: emailToken.attempts + 1 },
      });
      throw Object.assign(new Error('Kode salah'), { code: 'INVALID_CODE', status: 400 });
    }

    return { message: 'Kode valid' };
  }

  async resetPassword(email: string, code: string, newPassword: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) {
      throw Object.assign(new Error('Kode tidak valid atau kedaluwarsa'), { code: 'INVALID_TOKEN', status: 400 });
    }

    const emailToken = await prisma.emailToken.findFirst({
      where: { userId: user.id, type: 'RESET', usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!emailToken) {
      throw Object.assign(new Error('Kode tidak valid atau kedaluwarsa'), { code: 'INVALID_TOKEN', status: 400 });
    }

    if (emailToken.attempts >= env.auth.emailCodeMaxAttempts) {
      throw Object.assign(new Error('Terlalu banyak percobaan. Minta kode baru.'), { code: 'TOO_MANY_ATTEMPTS', status: 429 });
    }

    if (hashToken(code) !== emailToken.tokenHash) {
      await prisma.emailToken.update({
        where: { id: emailToken.id },
        data: { attempts: emailToken.attempts + 1 },
      });
      throw Object.assign(new Error('Kode salah'), { code: 'INVALID_CODE', status: 400 });
    }

    const passwordHash = await argon2.hash(newPassword);

    await prisma.$transaction([
      prisma.emailToken.update({
        where: { id: emailToken.id },
        data: { usedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    const subscription = await prisma.subscription.findFirst({
      where: { userId, status: 'ACTIVE', activeUntil: { gt: new Date() } },
      orderBy: { activeUntil: 'desc' },
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      timezone: user.timezone,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      isPremium: Boolean(subscription),
      premiumUntil: subscription?.activeUntil ?? null,
      role: user.role,
    };
  }

  async deleteAccount(userId: string): Promise<void> {
    await prisma.user.delete({ where: { id: userId } });
  }

  async updateProfile(userId: string, input: { name?: string; timezone?: string }) {
    const data: { name?: string; timezone?: string } = {};
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.timezone !== undefined) data.timezone = input.timezone;

    if (Object.keys(data).length === 0) {
      throw Object.assign(new Error('Tidak ada perubahan yang dikirim'), {
        code: 'VALIDATION_ERROR',
        status: 400,
      });
    }

    await prisma.user.update({ where: { id: userId }, data });
    return this.getProfile(userId);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    const valid = await argon2.verify(user.passwordHash, currentPassword);
    if (!valid) {
      throw Object.assign(new Error('Kata sandi saat ini salah'), {
        code: 'INVALID_CREDENTIALS',
        status: 401,
      });
    }

    const sameAsOld = await argon2.verify(user.passwordHash, newPassword);
    if (sameAsOld) {
      throw Object.assign(new Error('Kata sandi baru harus berbeda dari yang lama'), {
        code: 'VALIDATION_ERROR',
        status: 400,
      });
    }

    const passwordHash = await argon2.hash(newPassword);

    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async createEmailToken(userId: string, type: 'VERIFY' | 'RESET', expiryMinutes: number): Promise<string> {
    const code = Math.floor(Math.random() * 10 ** env.auth.emailCodeLength)
      .toString()
      .padStart(env.auth.emailCodeLength, '0');
    const tokenHash = hashToken(code);

    await prisma.emailToken.create({
      data: {
        userId,
        type,
        tokenHash,
        expiresAt: addMinutes(new Date(), expiryMinutes),
      },
    });

    return code;
  }

}

export const authService = new AuthService();
