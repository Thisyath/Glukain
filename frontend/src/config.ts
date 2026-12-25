/**
 * Konfigurasi frontend yang dapat diatur per lingkungan lewat variabel VITE_*.
 * Semua nilai bawaan di sini sama dengan nilai yang sebelumnya di-hardcode.
 */
function readText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() !== '' ? value : fallback;
}

function readNumber(value: unknown, fallback: number): number {
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function readList(value: unknown, fallback: string[]): string[] {
  if (typeof value === 'string' && value.trim() !== '') {
    const items = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (items.length > 0) return items;
  }
  return fallback;
}

const viteEnv = import.meta.env;

export const appConfig = {
  apiBaseUrl: readText(viteEnv.VITE_API_BASE_URL, ''),
  apiTimeoutMs: readNumber(viteEnv.VITE_API_TIMEOUT_MS, 10000),
  chatTimeoutMs: readNumber(viteEnv.VITE_CHAT_TIMEOUT_MS, 45000),
  foodAnalysisTimeoutMs: readNumber(viteEnv.VITE_FOOD_ANALYSIS_TIMEOUT_MS, 60000),
  documentPollIntervalMs: readNumber(viteEnv.VITE_DOCUMENT_POLL_INTERVAL_MS, 2000),
  confirmPollIntervalMs: readNumber(viteEnv.VITE_CONFIRM_POLL_INTERVAL_MS, 2000),
  maxUploadSizeMb: readNumber(viteEnv.VITE_MAX_UPLOAD_SIZE_MB, 10),
  resendCooldownSeconds: readNumber(viteEnv.VITE_RESEND_COOLDOWN_SECONDS, 60),
  emailCodeTtlMinutes: readNumber(viteEnv.VITE_EMAIL_CODE_TTL_MINUTES, 10),
  emailCodeLength: readNumber(viteEnv.VITE_EMAIL_CODE_LENGTH, 6),
  passwordMinLength: readNumber(viteEnv.VITE_PASSWORD_MIN_LENGTH, 8),
  passwordRecommendedLength: readNumber(viteEnv.VITE_PASSWORD_RECOMMENDED_LENGTH, 12),
  premiumPrice: readNumber(viteEnv.VITE_PREMIUM_PRICE, 49000),
  premiumDurationDays: readNumber(viteEnv.VITE_PREMIUM_DURATION_DAYS, 30),
  loginMaxAttempts: readNumber(viteEnv.VITE_LOGIN_MAX_ATTEMPTS, 5),
  loginLockoutMinutes: readNumber(viteEnv.VITE_LOGIN_LOCKOUT_MINUTES, 15),
  dailyUploadQuota: readNumber(viteEnv.VITE_DAILY_UPLOAD_QUOTA, 10),
  supportEmail: readText(viteEnv.VITE_SUPPORT_EMAIL, 'dukungan@glukain.example'),
  privacyEffectiveDate: readText(viteEnv.VITE_PRIVACY_EFFECTIVE_DATE, '25 Desember 2026'),
  glucoseChartSafeMax: readNumber(viteEnv.VITE_GLUCOSE_CHART_SAFE_MAX, 160),
  glucoseChartWarningMax: readNumber(viteEnv.VITE_GLUCOSE_CHART_WARNING_MAX, 250),
  glucoseChartAxisFloor: readNumber(viteEnv.VITE_GLUCOSE_CHART_AXIS_FLOOR, 300),
  chatMaxMessageLength: readNumber(viteEnv.VITE_CHAT_MAX_MESSAGE_LENGTH, 1000),
  foodHistoryLimit: readNumber(viteEnv.VITE_FOOD_HISTORY_LIMIT, 8),
  medicationMaxTimesPerDay: readNumber(viteEnv.VITE_MEDICATION_MAX_TIMES_PER_DAY, 6),
  snapLoadTimeoutMs: readNumber(viteEnv.VITE_SNAP_LOAD_TIMEOUT_MS, 10000),
  popupOpenTimeoutMs: readNumber(viteEnv.VITE_POPUP_OPEN_TIMEOUT_MS, 10000),
  statusPollIntervalMs: readNumber(viteEnv.VITE_STATUS_POLL_INTERVAL_MS, 3000),
  statusPollTimeoutMs: readNumber(viteEnv.VITE_STATUS_POLL_TIMEOUT_MS, 180000),
  midtransVerifyIntervalMs: readNumber(viteEnv.VITE_MIDTRANS_VERIFY_INTERVAL_MS, 12000),
  midtransSnapScriptUrlProduction: readText(
    viteEnv.VITE_MIDTRANS_SNAP_SCRIPT_URL_PRODUCTION,
    'https://app.midtrans.com/snap/snap.js'
  ),
  midtransSnapScriptUrlSandbox: readText(
    viteEnv.VITE_MIDTRANS_SNAP_SCRIPT_URL_SANDBOX,
    'https://app.sandbox.midtrans.com/snap/snap.js'
  ),
  midtransPreconnectUrlsProduction: readList(
    viteEnv.VITE_MIDTRANS_PRECONNECT_URLS_PRODUCTION,
    ['https://app.midtrans.com', 'https://snap-assets.midtrans.com']
  ),
  midtransPreconnectUrlsSandbox: readList(
    viteEnv.VITE_MIDTRANS_PRECONNECT_URLS_SANDBOX,
    ['https://app.sandbox.midtrans.com', 'https://snap-assets.sandbox.midtrans.com']
  ),
} as const;
