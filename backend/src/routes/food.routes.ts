import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { foodService } from '../services/food.service';
import { authJwt } from '../middlewares/authJwt';
import { requirePatient } from '../middlewares/requirePatient';
import { prisma } from '../lib/prisma';

async function isPremium(userId: string): Promise<boolean> {
  const sub = await prisma.subscription.findFirst({
    where: { userId, status: 'ACTIVE', activeUntil: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  return Boolean(sub);
}

const router = Router();

router.use(authJwt, requirePatient);

const uploadDir = `${env.upload.dir.replace(/[\\/]+$/, '')}/food`;
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${uuidv4()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: env.upload.maxSize },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    cb(
      Object.assign(new Error('Format foto harus JPG, PNG, atau WEBP'), {
        status: 415,
        code: 'UNSUPPORTED_MEDIA_TYPE',
      })
    );
  },
});

router.post('/analyses', authJwt, upload.single('photo'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Foto wajib diunggah' },
      });
    }

    const premium = await isPremium(req.user!.id);
    if (!premium) {
      return res.status(403).json({
        error: { code: 'PREMIUM_REQUIRED', message: 'Fitur ini khusus pengguna Premium. Berlangganan untuk memakainya.' },
      });
    }

    const data = await foodService.analyze(req.user!.id, req.file);
    res.status(201).json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.get('/analyses', authJwt, async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const data = await foodService.list(req.user!.id, limit);
    res.json({ data });
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.delete('/analyses/:id', authJwt, async (req: Request, res: Response) => {
  try {
    await foodService.delete(req.user!.id, req.params.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

router.delete('/analyses', authJwt, async (req: Request, res: Response) => {
  try {
    await foodService.clear(req.user!.id);
    res.status(204).send();
  } catch (error: any) {
    res.status(error.status || 500).json({
      error: { code: error.code || 'INTERNAL_ERROR', message: error.message },
    });
  }
});

export default router;
