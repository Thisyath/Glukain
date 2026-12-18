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
  async createCheckout(input: CheckoutInput) {
    if (!env.midtrans.serverKey || !env.midtrans.clientKey) {
      throw Object.assign(new Error('Midtrans belum dikonfigurasi'), {
        code: 'PAYMENT_NOT_CONFIGURED',
        status: 503,
      });
    }

    const orderId = `GLUKAIN-${Date.now()}-${input.userId.slice(0, 8)}`;

    await prisma.subscription.create({
      data: {
        userId: input.userId,
        orderId,
        amount: input.amount,
        status: 'PENDING',
      },
    });

    const body = {
      transaction_details: { order_id: orderId, gross_amount: input.amount },
      customer_details: { first_name: input.userName, email: input.userEmail },
      credit_card: { secure: true },
    };

    const res = await fetch(`${SNAP_BASE}/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: authHeader(),
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      throw Object.assign(new Error(`Midtrans error: ${text}`), {
        code: 'PAYMENT_ERROR',
        status: 502,
      });
    }

    const data: any = await res.json();
    return { orderId, token: data.token as string, redirectUrl: data.redirect_url as string };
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

    let status: 'PENDING' | 'ACTIVE' | 'FAILED' | 'EXPIRED' = 'PENDING';
    let paidAt: Date | null = null;
    let activeUntil: Date | null = null;

    if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
      status = 'ACTIVE';
      paidAt = new Date();
      const base = sub.activeUntil && sub.activeUntil > new Date() ? sub.activeUntil : new Date();
      activeUntil = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
    } else if (transactionStatus === 'pending') {
      status = 'PENDING';
    } else if (transactionStatus === 'deny' || transactionStatus === 'cancel') {
      status = 'FAILED';
    } else if (transactionStatus === 'expire') {
      status = 'EXPIRED';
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

    const res = await fetch(`${API_BASE}/${orderId}/status`, {
      headers: { Authorization: authHeader(), Accept: 'application/json' },
    });
    if (!res.ok) {
      const text = await res.text();
      throw Object.assign(new Error(`Midtrans error: ${text}`), { code: 'PAYMENT_ERROR', status: 502 });
    }
    const data: any = await res.json();

    const transactionStatus = data.transaction_status as string;
    const transactionId = data.transaction_id as string | undefined;

    let status: 'PENDING' | 'ACTIVE' | 'FAILED' | 'EXPIRED' = sub.status as any;
    let paidAt: Date | null = sub.paidAt;
    let activeUntil: Date | null = sub.activeUntil;

    if (transactionStatus === 'capture' || transactionStatus === 'settlement') {
      status = 'ACTIVE';
      paidAt = paidAt ?? new Date();
      const base = activeUntil && activeUntil > new Date() ? activeUntil : new Date();
      activeUntil = activeUntil ?? new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
    } else if (transactionStatus === 'pending') {
      status = 'PENDING';
    } else if (transactionStatus === 'deny' || transactionStatus === 'cancel') {
      status = 'FAILED';
    } else if (transactionStatus === 'expire') {
      status = 'EXPIRED';
    }

    await prisma.subscription.update({
      where: { id: sub.id },
      data: {
        status,
        midtransTransactionId: transactionId ?? sub.midtransTransactionId,
        paidAt,
        activeUntil,
      },
    });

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