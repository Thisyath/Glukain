import { prisma } from '../lib/prisma';
import { env } from '../config/env';
import crypto from 'crypto';

// Peringatan bila mode (sandbox/production) tidak cocok dengan format kunci Midtrans.
if (env.midtrans.serverKey || env.midtrans.clientKey) {
  const serverSandbox = env.midtrans.serverKey.startsWith('SB-');
  const clientSandbox = env.midtrans.clientKey.startsWith('SB-');
  if (serverSandbox !== clientSandbox || serverSandbox !== !env.midtrans.isProduction) {
    console.warn(
      '[PAYMENT] Kunci Midtrans tidak konsisten: serverKey sandbox=' +
        serverSandbox +
        ', clientKey sandbox=' +
        clientSandbox +
        ', isProduction=' +
        env.midtrans.isProduction +
        '. Pastikan kedua kunci dari mode yang sama.'
    );
  }
}

const SNAP_BASE = env.midtrans.isProduction
  ? 'https://app.midtrans.com/snap/v1'
  : 'https://app.sandbox.midtrans.com/snap/v1';

const API_BASE = env.midtrans.isProduction
  ? 'https://api.midtrans.com/v2'
  : 'https://api.sandbox.midtrans.com/v2';

const MIDTRANS_TIMEOUT_MS = 8000;
const PENDING_PAYMENT_TTL_MS = 24 * 60 * 60 * 1000;

async function fetchMidtransText(
  url: string,
  init: RequestInit = {}
): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MIDTRANS_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw Object.assign(new Error('Midtrans tidak merespons. Coba lagi beberapa saat lagi.'), {
        code: 'PAYMENT_TIMEOUT',
        status: 504,
      });
    }
    throw Object.assign(new Error('Gagal terhubung ke Midtrans. Periksa koneksi lalu coba lagi.'), {
      code: 'PAYMENT_UNAVAILABLE',
      status: 502,
    });
  } finally {
    clearTimeout(timer);
  }
}

function authHeader() {
  const creds = Buffer.from(`${env.midtrans.serverKey}:`).toString('base64');
  return `Basic ${creds}`;
}

export interface CheckoutInput {
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
}

export class PaymentService {
  private checkoutLocks = new Map<string, Promise<void>>();

  private async withCheckoutLock<T>(userId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.checkoutLocks.get(userId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.catch(() => undefined).then(() => gate);
    this.checkoutLocks.set(userId, queued);
    await previous.catch(() => undefined);
    try {
      return await task();
    } finally {
      release();
      if (this.checkoutLocks.get(userId) === queued) {
        this.checkoutLocks.delete(userId);
      }
    }
  }

  private async expireOtherPending(userId: string, exceptId?: string) {
    return prisma.subscription.updateMany({
      where: {
        userId,
        status: 'PENDING',
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      data: { status: 'EXPIRED' },
    });
  }

  /**
   * Ubah PENDING kedaluwarsa menjadi EXPIRED (tidak menghapus riwayat).
   * Dipanggil oleh job berkala, aman dijalankan berulang kali.
   */
  async expireStalePendingSubscriptions(now = new Date()) {
    const cutoff = new Date(now.getTime() - PENDING_PAYMENT_TTL_MS);
    const result = await prisma.subscription.updateMany({
      where: {
        status: 'PENDING',
        paidAt: null,
        OR: [
          { expiresAt: { lt: now } },
          { expiresAt: null, createdAt: { lt: cutoff } },
        ],
      },
      data: { status: 'EXPIRED' },
    });
    if (result.count > 0) {
      console.info(`[PAYMENT] ${result.count} subscription PENDING kedaluwarsa diubah menjadi EXPIRED`);
    }
    return result.count;
  }

  async createCheckout(input: CheckoutInput) {
    if (!env.midtrans.serverKey || !env.midtrans.clientKey) {
      throw Object.assign(new Error('Midtrans belum dikonfigurasi'), {
        code: 'PAYMENT_NOT_CONFIGURED',
        status: 503,
      });
    }

    return this.withCheckoutLock(input.userId, async () => {
      const startedAt = Date.now();
      const now = new Date();
      const pending = await prisma.subscription.findMany({
        where: { userId: input.userId, status: 'PENDING' },
        orderBy: { createdAt: 'desc' },
      });
      const reusable = pending.find((sub) => {
        const expiresAt =
          sub.expiresAt ?? new Date(sub.createdAt.getTime() + PENDING_PAYMENT_TTL_MS);
        return (
          sub.amount === input.amount &&
          expiresAt > now &&
          Boolean(sub.snapToken) &&
          Boolean(sub.redirectUrl)
        );
      });

      if (reusable) {
        if (pending.some((sub) => sub.id !== reusable.id)) {
          await this.expireOtherPending(input.userId, reusable.id);
        }
        console.info(
          `[PAYMENT] reuse PENDING order=${reusable.orderId} umur=${Date.now() - reusable.createdAt.getTime()}ms`
        );
        return {
          orderId: reusable.orderId,
          token: reusable.snapToken as string,
          redirectUrl: reusable.redirectUrl as string,
          reused: true,
        };
      }

      if (pending.length > 0) {
        // PENDING lama kedaluwarsa/beda paket/tokennya hilang: simpan riwayat, ubah status.
        await this.expireOtherPending(input.userId);
      }

      const orderId = `GLUKAIN-${Date.now()}-${input.userId.slice(0, 8)}-${crypto
        .randomBytes(4)
        .toString('hex')}`;
      const expiresAt = new Date(Date.now() + PENDING_PAYMENT_TTL_MS);
      const sub = await prisma.subscription.create({
        data: {
          userId: input.userId,
          orderId,
          amount: input.amount,
          status: 'PENDING',
          expiresAt,
        },
      });

      const body = {
        transaction_details: { order_id: orderId, gross_amount: input.amount },
        customer_details: { first_name: input.userName, email: input.userEmail },
        credit_card: { secure: true },
      };

      try {
        const { ok, status, text } = await fetchMidtransText(`${SNAP_BASE}/transactions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: authHeader(),
          },
          body: JSON.stringify(body),
        });

        if (!ok) {
          console.error(
            `[PAYMENT] Midtrans create failed order=${orderId} status=${status} body=${text.slice(0, 500)}`
          );
          throw Object.assign(
            new Error('Gagal membuat transaksi pembayaran. Coba lagi beberapa saat lagi.'),
            {
              code: 'PAYMENT_ERROR',
              status: 502,
            }
          );
        }

        let data: any;
        try {
          data = JSON.parse(text);
        } catch {
          console.error(`[PAYMENT] Respons Midtrans tidak valid order=${orderId}`);
          throw Object.assign(
            new Error('Respons layanan pembayaran tidak valid. Coba lagi beberapa saat lagi.'),
            {
              code: 'PAYMENT_ERROR',
              status: 502,
            }
          );
        }
        if (!data?.token || !data?.redirect_url) {
          console.error(`[PAYMENT] Token/redirect Midtrans tidak lengkap order=${orderId}`);
          throw Object.assign(
            new Error('Token pembayaran tidak lengkap. Coba lagi beberapa saat lagi.'),
            {
              code: 'PAYMENT_ERROR',
              status: 502,
            }
          );
        }

        await prisma.subscription.update({
          where: { id: sub.id },
          data: {
            snapToken: data.token as string,
            redirectUrl: data.redirect_url as string,
          },
        });
        await this.expireOtherPending(input.userId, sub.id).catch((cleanupErr) => {
          console.error('[PAYMENT] Gagal mengubah PENDING lama menjadi EXPIRED', cleanupErr);
        });
        console.info(
          `[PAYMENT] checkout dibuat order=${orderId} ms=${Date.now() - startedAt}`
        );
        return {
          orderId,
          token: data.token as string,
          redirectUrl: data.redirect_url as string,
          reused: false,
        };
      } catch (err) {
        console.error(`[PAYMENT] createCheckout gagal order=${orderId}`, err);
        // Jangan tinggalkan langganan PENDING yatim bila pembuatan transaksi gagal/timeout.
        await prisma.subscription.delete({ where: { id: sub.id } }).catch(() => {});
        throw err;
      }
    });
  }

  async handleNotification(payload: any) {
    const orderId = payload.order_id as string;
    const statusCode = payload.status_code as string;
    const grossAmount = payload.gross_amount as string;
    const signature = payload.signature_key as string;

    const expected = crypto
      .createHash('sha512')
      .update(orderId + statusCode + grossAmount + env.midtrans.serverKey)
      .digest('hex');

    if (expected !== signature) {
      throw Object.assign(new Error('Signature tidak valid'), { code: 'INVALID_SIGNATURE', status: 403 });
    }

    const sub = await prisma.subscription.findUnique({ where: { orderId } });
    if (!sub) {
      throw Object.assign(new Error('Order tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    const transactionStatus = payload.transaction_status as string;
    const transactionId = payload.transaction_id as string | undefined;

    let status: 'PENDING' | 'ACTIVE' | 'FAILED' | 'EXPIRED' = sub.status as any;
    let paidAt: Date | null = sub.paidAt;
    let activeUntil: Date | null = sub.activeUntil;

    if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
      status = 'ACTIVE';
      // Idempoten: replay webhook saat langganan sudah ACTIVE tidak menambah 30 hari lagi.
      if (sub.status !== 'ACTIVE' || !paidAt || !activeUntil) {
        paidAt = paidAt ?? new Date();
        const base = activeUntil && activeUntil > new Date() ? activeUntil : new Date();
        activeUntil = activeUntil ?? new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
      }
    } else if (transactionStatus === 'pending') {
      // Jangan turunkan langganan yang sudah ACTIVE karena notifikasi status lama.
      if (sub.status !== 'ACTIVE') status = 'PENDING';
    } else if (transactionStatus === 'deny' || transactionStatus === 'cancel') {
      if (sub.status !== 'ACTIVE') status = 'FAILED';
    } else if (transactionStatus === 'expire') {
      if (sub.status !== 'ACTIVE') status = 'EXPIRED';
    }

    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status,
        midtransTransactionId: transactionId ?? sub.midtransTransactionId,
        paidAt: paidAt ?? sub.paidAt,
        activeUntil: activeUntil ?? sub.activeUntil,
      },
    });

    // Pembayaran sah: batalkan PENDING lain milik pengguna yang sama.
    if (status === 'ACTIVE') {
      await this.expireOtherPending(sub.userId, sub.id);
    }

    return { orderId, status };
  }

  async verifyPayment(orderId: string) {
    if (!env.midtrans.serverKey) {
      throw Object.assign(new Error('Midtrans belum dikonfigurasi'), { code: 'PAYMENT_NOT_CONFIGURED', status: 503 });
    }

    const sub = await prisma.subscription.findUnique({ where: { orderId } });
    if (!sub) {
      throw Object.assign(new Error('Order tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }

    const { ok, status: midtransHttpStatus, text } = await fetchMidtransText(`${API_BASE}/${orderId}/status`, {
      headers: { Authorization: authHeader(), Accept: 'application/json' },
    });
    if (!ok) {
      console.error(
        `[PAYMENT] Midtrans status failed order=${orderId} status=${midtransHttpStatus} body=${text.slice(0, 500)}`
      );
      throw Object.assign(
        new Error('Gagal memeriksa status pembayaran. Coba lagi beberapa saat lagi.'),
        { code: 'PAYMENT_ERROR', status: 502 }
      );
    }
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      console.error(`[PAYMENT] Respons status Midtrans tidak valid order=${orderId}`);
      throw Object.assign(
        new Error('Respons layanan pembayaran tidak valid. Coba lagi beberapa saat lagi.'),
        {
          code: 'PAYMENT_ERROR',
          status: 502,
        }
      );
    }

    const transactionStatus = data.transaction_status as string;
    const transactionId = data.transaction_id as string | undefined;

    // Baca ulang setelah memanggil Midtrans: webhook bisa saja mengaktifkan
    // langganan selama request status berlangsung.
    const latest = await prisma.subscription.findUnique({ where: { id: sub.id } });
    if (!latest) {
      throw Object.assign(new Error('Order tidak ditemukan'), { code: 'NOT_FOUND', status: 404 });
    }
    let status: 'PENDING' | 'ACTIVE' | 'FAILED' | 'EXPIRED' = latest.status as any;
    let paidAt: Date | null = latest.paidAt;
    let activeUntil: Date | null = latest.activeUntil;
    let shouldUpdate = false;
    let onlyIfNotActive = false;

    if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
      status = 'ACTIVE';
      // Idempoten: hanya aktivasi pertama yang mengisi paidAt/activeUntil.
      if (latest.status !== 'ACTIVE') {
        paidAt = paidAt ?? new Date();
        const base = activeUntil && activeUntil > new Date() ? activeUntil : new Date();
        activeUntil = activeUntil ?? new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
        shouldUpdate = true;
      }
    } else if (transactionStatus === 'pending') {
      // Jangan turunkan status ACTIVE hanya karena respons pending yang basi.
      if (latest.status !== 'ACTIVE') {
        status = 'PENDING';
        shouldUpdate = true;
        onlyIfNotActive = true;
      }
    } else if (transactionStatus === 'deny' || transactionStatus === 'cancel') {
      if (latest.status !== 'ACTIVE') {
        status = 'FAILED';
        shouldUpdate = true;
        onlyIfNotActive = true;
      }
    } else if (transactionStatus === 'expire') {
      if (latest.status !== 'ACTIVE') {
        status = 'EXPIRED';
        shouldUpdate = true;
        onlyIfNotActive = true;
      }
    }
    // transaction_status tidak ada (mis. 404 dari Midtrans): jangan tulis apa pun.

    if (shouldUpdate && onlyIfNotActive) {
      const updated = await prisma.subscription.updateMany({
        where: { id: latest.id, status: { not: 'ACTIVE' } },
        data: {
          status,
          midtransTransactionId: transactionId ?? latest.midtransTransactionId,
          paidAt,
          activeUntil,
        },
      });
      if (updated.count === 0) {
        const refreshed = await prisma.subscription.findUnique({ where: { id: sub.id } });
        if (refreshed) {
          status = refreshed.status as any;
          paidAt = refreshed.paidAt;
          activeUntil = refreshed.activeUntil;
        }
      }
    } else if (shouldUpdate) {
      await prisma.subscription.update({
        where: { id: latest.id },
        data: {
          status,
          midtransTransactionId: transactionId ?? latest.midtransTransactionId,
          paidAt,
          activeUntil,
        },
      });
    }

    if (status === 'ACTIVE') {
      await this.expireOtherPending(latest.userId, latest.id);
    }

    return { orderId, status, transactionStatus };
  }

  async getStatus(userId: string) {
    const sub = await prisma.subscription.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return sub;
  }
}

export const paymentService = new PaymentService();
