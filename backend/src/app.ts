import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { apiLimiter } from './middlewares/rateLimit';

// Routes
import authRoutes from './routes/auth.routes';
import documentsRoutes from './routes/documents.routes';
import dashboardRoutes from './routes/dashboard.routes';
import medicationsRoutes from './routes/medications.routes';
import foodRoutes from './routes/food.routes';
import chatRoutes from './routes/chat.routes';
import adminRoutes from './routes/admin.routes';
import notificationsRoutes from './routes/notifications.routes';
import paymentsRoutes from './routes/payments.routes';

const app = express();

// Di belakang proxy produksi (Railway edge -> nginx -> backend = 2 hop).
// Tanpa ini, express-rate-limit melihat semua pengguna sebagai satu IP dan
// validasi X-Forwarded-For bisa error. Di lokal tanpa proxy, pengaturan ini
// tidak mengubah req.ip (tidak ada header XFF).
app.set('trust proxy', env.trustProxyHops);

// Security middleware
app.use(helmet());
app.use(cors({
  origin: env.frontendOrigin,
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());
app.use(apiLimiter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', db: 'up', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/documents', documentsRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/medications', medicationsRoutes);
app.use('/api/v1/food', foodRoutes);
app.use('/api/v1/chat', chatRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/notifications', notificationsRoutes);
app.use('/api/v1/payments', paymentsRoutes);
app.use('/api/v1', dashboardRoutes); // /recommendations, /alerts, /history

// Error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // Batas ukuran file dari multer -> 413 (bukan 500)
  if (err?.name === 'MulterError') {
    const maxSizeMb = Math.round(env.upload.maxSize / (1024 * 1024));
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      error: {
        code: err.code,
        message:
          err.code === 'LIMIT_FILE_SIZE'
            ? `Ukuran file melebihi batas maksimal ${maxSizeMb} MB`
            : err.message,
      },
    });
  }

  console.error(err);
  res.status(err.status || 500).json({
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'Terjadi kesalahan server',
    },
  });
});

export default app;
