import { Router } from 'express';
import { z } from 'zod';
import { authJwt } from '../middlewares/authJwt';
import { requirePatient } from '../middlewares/requirePatient';
import { paymentService } from '../services/payment.service';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';

const router = Router();

const checkoutSchema = z.object({
  amount: z.number().int().positive().default(49000),
});

router.post('/checkout', authJwt, requirePatient, async (req, res, next) => {
  try {
    const { amount } = checkoutSchema.parse(req.body ?? {});
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Pengguna tidak ditemukan' } });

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

router.get('/config', (req, res) => {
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