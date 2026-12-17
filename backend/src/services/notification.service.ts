import { prisma } from '../lib/prisma';

// Sumber data notifikasi: tabel `notifications` di database (Prisma model Notification).
// Dibuat otomatis di classification.service.ts saat hasil pemeriksaan terkonfirmasi
// memiliki fase HIGH_RISK (HbA1c >= 9.0, gula darah puasa >= 250, dll.).
// API: GET /api/v1/notifications, GET /unread-count, PATCH /:id/read, POST /read-all.
// Uji coba: unggah dokumen lab, konfirmasi nilai yang menghasilkan fase Berisiko Tinggi,
// lalu buka halaman Notifikasi. Jika tidak ada fase high risk, daftar kosong (bukan data dummy).
export class NotificationService {
  async list(userId: string, type?: string, unread?: boolean, page = 1, limit = 20) {
    const where: any = { userId };
    if (type) where.type = type;
    if (unread) where.isRead = false;

    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where }),
    ]);

    return { items, page, limit, total };
  }

  async unreadCount(userId: string): Promise<number> {
    return prisma.notification.count({ where: { userId, isRead: false } });
  }

  async markRead(userId: string, id: string) {
    const res = await prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    if (res.count === 0) {
      throw Object.assign(new Error('Notifikasi tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }
  }

  async readAll(userId: string) {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}

export const notificationService = new NotificationService();
