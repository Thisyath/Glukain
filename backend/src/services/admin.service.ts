import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import { emailService } from './email.service';
import { authService } from './auth.service';

function audit(data: {
  actorId: string;
  actorRole: 'PATIENT' | 'ADMIN';
  targetUserId?: string;
  action: string;
  reason?: string;
  ip?: string;
  meta?: any;
}) {
  return prisma.auditLog.create({
    data: {
      userId: data.actorId,
      actorRole: data.actorRole as any,
      targetUserId: data.targetUserId,
      action: data.action,
      reason: data.reason,
      ip: data.ip,
      meta: data.meta,
    },
  });
}

export class AdminService {
  private async lastLoginAt(userId: string): Promise<string | null> {
    const log = await prisma.auditLog.findFirst({
      where: { userId, action: 'LOGIN' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    return log?.createdAt?.toISOString() ?? null;
  }

  private async subscriptionStatus(userId: string): Promise<{ status: string; activeUntil: string | null }> {
    const sub = await prisma.subscription.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, activeUntil: true },
    });
    if (!sub) return { status: 'FREE', activeUntil: null };
    return { status: sub.status, activeUntil: sub.activeUntil?.toISOString() ?? null };
  }

  private async documentCount(userId: string): Promise<number> {
    return prisma.medicalDocument.count({ where: { userId } });
  }

  async listUsers(query: string, page: number, limit: number) {
    const where: any = query
      ? {
          OR: [
            { name: { contains: query } },
            { email: { contains: query } },
          ],
        }
      : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          emailVerifiedAt: true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    // Query batch alih-alih 3 query per user (N+1); bentuk respons tetap identik.
    const userIds = users.map((u) => u.id);
    const [loginLogs, subs, docCounts] = await Promise.all([
      prisma.auditLog.findMany({
        where: { userId: { in: userIds }, action: 'LOGIN' },
        orderBy: { createdAt: 'desc' },
        select: { userId: true, createdAt: true },
      }),
      prisma.subscription.findMany({
        where: { userId: { in: userIds } },
        orderBy: { createdAt: 'desc' },
        select: { userId: true, status: true },
      }),
      prisma.medicalDocument.groupBy({
        by: ['userId'],
        where: { userId: { in: userIds } },
        _count: { _all: true },
      }),
    ]);

    const lastLoginByUser = new Map<string, string>();
    for (const log of loginLogs) {
      if (log.userId && !lastLoginByUser.has(log.userId)) {
        lastLoginByUser.set(log.userId, log.createdAt.toISOString());
      }
    }
    const subByUser = new Map<string, string>();
    for (const sub of subs) {
      if (!subByUser.has(sub.userId)) subByUser.set(sub.userId, sub.status);
    }
    const docCountByUser = new Map<string, number>();
    for (const c of docCounts) docCountByUser.set(c.userId, c._count._all);

    const items = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerifiedAt: u.emailVerifiedAt,
      createdAt: u.createdAt,
      lastLoginAt: lastLoginByUser.get(u.id) ?? null,
      documentCount: docCountByUser.get(u.id) ?? 0,
      subscriptionStatus: subByUser.get(u.id) ?? 'FREE',
    }));

    return { items, page, limit, total };
  }

  async getUser(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        timezone: true,
        emailVerifiedAt: true,
        createdAt: true,
        failedLoginCount: true,
        lockedUntil: true,
      },
    });
    if (!user) {
      throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }
    const [lastLoginAt, sub, docCount] = await Promise.all([
      this.lastLoginAt(user.id),
      this.subscriptionStatus(user.id),
      this.documentCount(user.id),
    ]);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      timezone: user.timezone,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
      lastLoginAt,
      documentCount: docCount,
      subscriptionStatus: sub.status,
      activeUntil: sub.activeUntil,
      failedLoginCount: user.failedLoginCount,
      lockedUntil: user.lockedUntil,
    };
  }

  async unlock(targetId: string, reason: string, actorId: string, ip?: string) {
    const user = await prisma.user.findUnique({ where: { id: targetId } });
    if (!user) throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });

    await prisma.user.update({
      where: { id: targetId },
      data: { failedLoginCount: 0, lockedUntil: null },
    });

    await audit({
      actorId,
      actorRole: 'ADMIN',
      targetUserId: targetId,
      action: 'ADMIN_UNLOCK',
      reason,
      ip,
    });
  }

  async resendVerification(targetId: string, reason: string, actorId: string, ip?: string) {
    const user = await prisma.user.findUnique({ where: { id: targetId } });
    if (!user) throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });

    // Samakan dengan alur pengguna: kirim KODE 6 digit (halaman verify-email hanya menerima
    // kode, bukan ?token=). Kode lama yang belum terpakai digugurkan saat kode baru dibuat.
    const validityMinutes = env.auth.adminVerifyCodeTtlMinutes;
    await prisma.emailToken.updateMany({
      where: { userId: user.id, type: 'VERIFY', usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = await authService.createEmailToken(user.id, 'VERIFY', validityMinutes);
    await emailService.sendVerification(user.email, user.name, code, validityMinutes);

    await audit({
      actorId,
      actorRole: 'ADMIN',
      targetUserId: targetId,
      action: 'ADMIN_RESEND_VERIFICATION',
      reason,
      ip,
    });
  }

  async passwordReset(targetId: string, reason: string, actorId: string, ip?: string) {
    const user = await prisma.user.findUnique({ where: { id: targetId } });
    if (!user) throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });

    // Sama seperti resendVerification: kirim kode 6 digit yang diterima halaman reset-password.
    const validityMinutes = env.auth.adminResetCodeTtlMinutes;
    await prisma.emailToken.updateMany({
      where: { userId: user.id, type: 'RESET', usedAt: null },
      data: { usedAt: new Date() },
    });

    const code = await authService.createEmailToken(user.id, 'RESET', validityMinutes);
    await emailService.sendPasswordReset(user.email, user.name, code, validityMinutes);

    await audit({
      actorId,
      actorRole: 'ADMIN',
      targetUserId: targetId,
      action: 'ADMIN_PASSWORD_RESET',
      reason,
      ip,
    });
  }

  async updateSubscription(
    targetId: string,
    payload: { action: 'EXTEND' | 'CANCEL'; days?: number; orderId?: string; reason: string },
    actorId: string,
    ip?: string
  ) {
    const user = await prisma.user.findUnique({ where: { id: targetId } });
    if (!user) throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });

    if (payload.action === 'EXTEND') {
      const days = payload.days && payload.days > 0 ? payload.days : env.payment.durationDays;
      const latest = await prisma.subscription.findFirst({
        where: { userId: targetId },
        orderBy: { createdAt: 'desc' },
      });
      const base = latest?.activeUntil && latest.activeUntil > new Date() ? latest.activeUntil : new Date();
      const newUntil = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

      if (latest) {
        await prisma.subscription.update({
          where: { id: latest.id },
          data: { status: 'ACTIVE', activeUntil: newUntil, orderId: payload.orderId ?? latest.orderId },
        });
      } else {
        await prisma.subscription.create({
          data: {
            userId: targetId,
            orderId: payload.orderId ?? `admin-${Date.now()}`,
            amount: 0,
            status: 'ACTIVE',
            activeUntil: newUntil,
            paidAt: new Date(),
          },
        });
      }

      await audit({
        actorId,
        actorRole: 'ADMIN',
        targetUserId: targetId,
        action: 'ADMIN_SUBSCRIPTION_EXTEND',
        reason: payload.reason,
        ip,
        meta: { days, activeUntil: newUntil },
      });

      return { activeUntil: newUntil };
    }

    // CANCEL
    const latest = await prisma.subscription.findFirst({
      where: { userId: targetId },
      orderBy: { createdAt: 'desc' },
    });
    if (latest) {
      await prisma.subscription.update({
        where: { id: latest.id },
        data: { status: 'EXPIRED', activeUntil: new Date() },
      });
    }

    await audit({
      actorId,
      actorRole: 'ADMIN',
      targetUserId: targetId,
      action: 'ADMIN_SUBSCRIPTION_CANCEL',
      reason: payload.reason,
      ip,
    });

    return { activeUntil: null };
  }

  async deleteUser(targetId: string, confirmEmail: string, reason: string, actorId: string, ip?: string) {
    const user = await prisma.user.findUnique({ where: { id: targetId } });
    if (!user) throw Object.assign(new Error('Pengguna tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    if (user.email.toLowerCase() !== confirmEmail.toLowerCase()) {
      throw Object.assign(new Error('Email konfirmasi tidak cocok'), { code: 'VALIDATION_ERROR', status: 400 });
    }

    // Admin terakhir tidak boleh dihapus
    if (user.role === 'ADMIN') {
      const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
      if (adminCount <= 1) {
        throw Object.assign(new Error('Admin terakhir tidak dapat dihapus'), { code: 'LAST_ADMIN', status: 409 });
      }
    }

    await audit({
      actorId,
      actorRole: 'ADMIN',
      targetUserId: targetId,
      action: 'ADMIN_DELETE_USER',
      reason,
      ip,
      meta: { email: user.email },
    });

    await prisma.user.delete({ where: { id: targetId } });
  }

  async extractionFailures(page: number, limit: number) {
    const where = { status: { in: ['FAILED', 'UNRECOGNIZED'] as any } };
    const [docs, total] = await Promise.all([
      prisma.medicalDocument.findMany({
        where,
        orderBy: { uploadedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          userId: true,
          originalName: true,
          status: true,
          errorMessage: true,
          uploadedAt: true,
        },
      }),
      prisma.medicalDocument.count({ where }),
    ]);
    return {
      items: docs.map((d) => ({
        id: d.id,
        userId: d.userId,
        originalName: d.originalName,
        status: d.status,
        errorMessage: d.errorMessage,
        uploadedAt: d.uploadedAt,
      })),
      page,
      limit,
      total,
    };
  }

  async auditLogs(params: {
    actorId?: string;
    targetId?: string;
    from?: string;
    to?: string;
    page: number;
    limit: number;
  }) {
    const where: any = {};
    if (params.actorId) where.userId = params.actorId;
    if (params.targetId) where.targetUserId = params.targetId;
    if (params.from || params.to) {
      where.createdAt = {};
      if (params.from) where.createdAt.gte = new Date(params.from);
      if (params.to) where.createdAt.lte = new Date(params.to);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      items: logs.map((l) => ({
        id: l.id.toString(),
        actorId: l.userId,
        targetId: l.targetUserId,
        action: l.action,
        reason: l.reason,
        createdAt: l.createdAt,
      })),
      page: params.page,
      limit: params.limit,
      total,
    };
  }
}

export const adminService = new AdminService();
