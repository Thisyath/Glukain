import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { medicationService } from '../services/medication.service';
import { authJwt } from '../middlewares/authJwt';
import { requirePatient } from '../middlewares/requirePatient';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(authJwt, requirePatient);

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format jam harus HH:MM');

const createSchema = z.object({
  name: z.string().trim().min(1, 'Nama obat wajib diisi').max(100),
  dose: z.string().trim().min(1, 'Dosis wajib diisi').max(50),
  times: z.array(timeSchema).min(1, 'Tambahkan minimal satu jam minum').max(env.medication.maxTimesPerDay),
});

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    dose: z.string().trim().min(1).max(50).optional(),
    isActive: z.boolean().optional(),
    times: z.array(timeSchema).min(1).max(env.medication.maxTimesPerDay).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Tidak ada perubahan' });

const logSchema = z.object({
  status: z.enum(['CONFIRMED', 'PENDING']),
});

router.get('/', authJwt, async (req: Request, res: Response) => {
  try {
    const data = await medicationService.getOverview(req.user!.id);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.post('/', authJwt, validate(createSchema), async (req: Request, res: Response) => {
  try {
    const data = await medicationService.create(req.user!.id, req.body);
    res.status(201).json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.patch('/:id', authJwt, validate(updateSchema), async (req: Request, res: Response) => {
  try {
    const data = await medicationService.update(req.user!.id, req.params.id, req.body);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.delete('/:id', authJwt, async (req: Request, res: Response) => {
  try {
    await medicationService.remove(req.user!.id, req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.patch('/logs/:logId', authJwt, validate(logSchema), async (req: Request, res: Response) => {
  try {
    await medicationService.setLogStatus(req.user!.id, req.params.logId, req.body.status);
    res.json({ data: { message: 'Status minum obat diperbarui' } });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

export default router;
