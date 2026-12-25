import dotenv from 'dotenv';
dotenv.config();

const midtransIsProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';

export const env = {
  port: parseInt(process.env.PORT || '3001'),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  // Jumlah hop proxy tepercaya di depan Express (Railway edge -> nginx -> backend = 2).
  trustProxyHops: parseInt(process.env.TRUST_PROXY_HOPS || '2'),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || '',
    accessTTL: parseInt(process.env.JWT_ACCESS_TTL || '900'),
    refreshTTLDays: parseInt(process.env.REFRESH_TTL_DAYS || '7'),
  },
  auth: {
    passwordMinLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8'),
    emailCodeLength: parseInt(process.env.EMAIL_CODE_LENGTH || '6'),
    emailCodeTtlMinutes: parseInt(process.env.EMAIL_CODE_TTL_MINUTES || '10'),
    emailCodeMaxAttempts: parseInt(process.env.EMAIL_CODE_MAX_ATTEMPTS || '5'),
    loginMaxAttempts: parseInt(process.env.LOGIN_MAX_ATTEMPTS || '5'),
    loginLockoutMinutes: parseInt(process.env.LOGIN_LOCKOUT_MINUTES || '15'),
    adminVerifyCodeTtlMinutes: parseInt(process.env.ADMIN_VERIFY_CODE_TTL_MINUTES || '15'),
    adminResetCodeTtlMinutes: parseInt(process.env.ADMIN_RESET_CODE_TTL_MINUTES || '30'),
  },
  rateLimit: {
    windowMinutes: parseInt(process.env.RATE_LIMIT_WINDOW_MINUTES || '15'),
    apiMax: parseInt(process.env.RATE_LIMIT_MAX || '100'),
    authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX || '60'),
    checkoutWindowSeconds: parseInt(process.env.CHECKOUT_RATE_LIMIT_WINDOW_SECONDS || '60'),
    checkoutMax: parseInt(process.env.CHECKOUT_RATE_LIMIT_MAX || '10'),
  },
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  // Kunci API Google Gemini untuk OCR dokumen lab, cek makanan, dan chatbot.
  // Wajib diisi agar ekstraksi dokumen berjalan (tanpa key, dokumen gagal dibaca).
  ai: {
    provider: process.env.AI_PROVIDER || 'gemini',
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || 'gemini-1.5-flash',
    baseUrl: process.env.AI_BASE_URL || '',
    geminiBaseUrl:
      process.env.AI_GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/models',
    groqBaseUrl: process.env.AI_GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
    openRouterBaseUrl: process.env.AI_OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    timeoutMs: parseInt(process.env.AI_TIMEOUT_MS || '25000'),
    extractionTimeoutMs: parseInt(process.env.AI_EXTRACTION_TIMEOUT_MS || '120000'),
    foodTimeoutMs: parseInt(process.env.AI_FOOD_TIMEOUT_MS || '30000'),
    maxOutputTokens: parseInt(process.env.AI_MAX_OUTPUT_TOKENS || '1024'),
  },
  // Brevo (HTTPS API) — satu-satunya jalur pengiriman email. Dipakai bila
  // BREVO_API_KEY dan EMAIL_FROM diisi; EMAIL_FROM harus alamat pengirim
  // yang sudah diverifikasi di Brevo.
  brevo: {
    apiKey: process.env.BREVO_API_KEY || '',
    from: process.env.EMAIL_FROM || '',
    apiUrl: process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email',
    timeoutMs: parseInt(process.env.BREVO_TIMEOUT_MS || '8000'),
  },
  // Kontak dukungan yang tampil di footer email (opsional; kosong = tanpa alamat).
  support: {
    email: process.env.SUPPORT_EMAIL || '',
  },
  upload: {
    dir: process.env.UPLOAD_DIR || './uploads',
    maxSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
    dailyQuota: parseInt(process.env.UPLOAD_DAILY_QUOTA || '10'),
    maxPdfPages: parseInt(process.env.UPLOAD_MAX_PDF_PAGES || '5'),
  },
  midtrans: {
    serverKey: process.env.MIDTRANS_SERVER_KEY || '',
    clientKey: process.env.MIDTRANS_CLIENT_KEY || '',
    isProduction: midtransIsProduction,
    snapBaseUrl:
      process.env.MIDTRANS_SNAP_BASE_URL ||
      (midtransIsProduction
        ? 'https://app.midtrans.com/snap/v1'
        : 'https://app.sandbox.midtrans.com/snap/v1'),
    apiBaseUrl:
      process.env.MIDTRANS_API_BASE_URL ||
      (midtransIsProduction
        ? 'https://api.midtrans.com/v2'
        : 'https://api.sandbox.midtrans.com/v2'),
    timeoutMs: parseInt(process.env.MIDTRANS_TIMEOUT_MS || '8000'),
  },
  payment: {
    price: parseInt(process.env.PREMIUM_PRICE || '49000'),
    durationDays: parseInt(process.env.PREMIUM_DURATION_DAYS || '30'),
    pendingTtlHours: parseInt(process.env.PENDING_PAYMENT_TTL_HOURS || '24'),
    cleanupCron: process.env.PAYMENT_CLEANUP_CRON || '*/15 * * * *',
  },
  chat: {
    historyLimit: parseInt(process.env.CHAT_HISTORY_LIMIT || '10'),
    maxMessageLength: parseInt(process.env.CHAT_MAX_MESSAGE_LENGTH || '1000'),
  },
  medication: {
    maxTimesPerDay: parseInt(process.env.MEDICATION_MAX_TIMES_PER_DAY || '6'),
  },
  dashboard: {
    chartMonths: parseInt(process.env.DASHBOARD_CHART_MONTHS || '6'),
  },
  // Ambang batas klasifikasi fase (dipakai classification.service).
  thresholds: {
    hba1cControlled: parseFloat(process.env.PHASE_HBA1C_CONTROLLED_MAX || '7.0'),
    hba1cNeedsAttention: parseFloat(process.env.PHASE_HBA1C_NEEDS_ATTENTION_MAX || '8.9'),
    hba1cHighRisk: parseFloat(process.env.PHASE_HBA1C_HIGH_RISK_MIN || '9.0'),
    fastingGlucoseHighRisk: parseFloat(process.env.PHASE_FASTING_GLUCOSE_HIGH_RISK_MIN || '250'),
    randomGlucoseHighRisk: parseFloat(process.env.PHASE_RANDOM_GLUCOSE_HIGH_RISK_MIN || '300'),
    systolicHighRisk: parseFloat(process.env.PHASE_SYSTOLIC_HIGH_RISK_MIN || '180'),
    diastolicHighRisk: parseFloat(process.env.PHASE_DIASTOLIC_HIGH_RISK_MIN || '120'),
  },
};
