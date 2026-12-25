import cron from 'node-cron';
import app from './app';
import { env } from './config/env';
import { paymentService } from './services/payment.service';

const PORT = env.port;

// Gagal-aman di production: jangan pernah start dengan secret kosong/lemah
// atau tanpa database. (Development lokal tidak terpengaruh.)
if (env.nodeEnv === 'production') {
  const secret = env.jwt.accessSecret;
  if (!secret || secret.length < 32 || secret === 'dev-secret-key-32chars-minimum-required') {
    console.error('[FATAL] Production: JWT_ACCESS_SECRET wajib diisi, minimal 32 karakter, dan bukan nilai default compose.');
    process.exit(1);
  }
  if (!env.databaseUrl) {
    console.error('[FATAL] Production: DATABASE_URL wajib diisi.');
    process.exit(1);
  }
}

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
cron.schedule(env.payment.cleanupCron, () => {
  void paymentService.expireStalePendingSubscriptions().catch((err) => {
    console.error('[PAYMENT] Job pembersihan PENDING kedaluwarsa gagal', err);
  });
});
