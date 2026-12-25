import cron from 'node-cron';
import app from './app';
import { env } from './config/env';
import { paymentService } from './services/payment.service';

const PORT = env.port;

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════════╗
  ║   Glukain API Server                             ║
  ║   AI Pemantau Mandiri Pasien Diabetes            ║
  ╠══════════════════════════════════════════════════╣
  ║   Server running on http://localhost:${PORT}        ║
  ║   Environment: ${env.nodeEnv.padEnd(36)}║
  ╚══════════════════════════════════════════════════╝
  `);
});

// Bersihkan PENDING kedaluwarsa secara berkala tanpa menghapus riwayat.
cron.schedule('*/15 * * * *', () => {
  void paymentService.expireStalePendingSubscriptions().catch((err) => {
    console.error('[PAYMENT] Job pembersihan PENDING kedaluwarsa gagal', err);
  });
});
