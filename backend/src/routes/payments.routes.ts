import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { authJwt } from '../middlewares/authJwt';
import { requirePatient } from '../middlewares/requirePatient';
import { paymentService } from '../services/payment.service';
import { env } from '../config/env';

const router = Router();

// Batasi percobaan checkout per pengguna agar tidak spam transaksi.
const checkoutRetryLabel =
  env.rateLimit.checkoutWindowSeconds % 60 === 0
    ? `${env.rateLimit.checkoutWindowSeconds / 60} menit`
    : `${env.rateLimit.checkoutWindowSeconds} detik`;

const checkoutLimiter = rateLimit({
  windowMs: env.rateLimit.checkoutWindowSeconds * 1000,
  max: env.rateLimit.checkoutMax,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  message: {
    error: {
      code: 'CHECKOUT_RATE_LIMITED',
      message: `Terlalu banyak percobaan pembayaran. Coba lagi dalam ${checkoutRetryLabel}.`,
    },
  },
});

const checkoutSchema = z.object({
  amount: z.number().int().positive().default(env.payment.price),
});

router.post('/checkout', authJwt, requirePatient, checkoutLimiter, async (req, res, next) => {
  try {
    const { amount } = checkoutSchema.parse(req.body ?? {});
    const user = req.user!;
    const result = await paymentService.createCheckout({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      amount,
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Webhook publik dari Midtrans (tanpa auth)
router.post('/notification', async (req, res, next) => {
  try {
    const result = await paymentService.handleNotification(req.body);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/config', (_req, res) => {
  res.json({
    data: {
      clientKey: env.midtrans.clientKey,
      isProduction: env.midtrans.isProduction,
    },
  });
});

router.post('/verify', authJwt, requirePatient, async (req, res, next) => {
  try {
    const orderId = z.string().parse(req.body?.orderId);
    const result = await paymentService.verifyPayment(orderId);
    res.json({ data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/status', authJwt, requirePatient, async (req, res, next) => {
  try {
    const sub = await paymentService.getStatus(req.user!.id);
    res.json({ data: sub });
  } catch (err) {
    next(err);
  }
});

export default router;
