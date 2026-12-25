import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeading from '../components/PageHeading';
import Button from '../components/Button';
import { Icon } from '../components/icons';
import { paymentsApi, type PaymentConfig, type SubscriptionStatus } from '../api/payments';
import { authApi } from '../api/auth';
import { appConfig } from '../config';

declare global {
  interface Window {
    snap?: {
      pay: (token: string, options: any) => void;
      hide?: () => void;
    };
  }
}

const PRICE = appConfig.premiumPrice;
const PLAN_DAYS = appConfig.premiumDurationDays;
const DEFAULT_PROGRESS_MESSAGE = 'Menyiapkan halaman pembayaran Midtrans…';
const CHECKOUT_PROGRESS_MESSAGE = 'Menyiapkan pembayaran…';
const POPUP_PROGRESS_MESSAGE = 'Membuka halaman pembayaran Midtrans…';
const SNAP_LOAD_TIMEOUT_MS = appConfig.snapLoadTimeoutMs;
const POPUP_OPEN_TIMEOUT_MS = appConfig.popupOpenTimeoutMs;
const POPUP_OPEN_TIMEOUT_SECONDS = Number((POPUP_OPEN_TIMEOUT_MS / 1000).toFixed(1));
const POPUP_WATCH_INTERVAL_MS = 150;
const PAYMENT_SUCCESS_REDIRECT_DELAY_MS = 200;
const STATUS_POLL_INTERVAL_MS = appConfig.statusPollIntervalMs;
const STATUS_POLL_TIMEOUT_MS = appConfig.statusPollTimeoutMs;
const MIDTRANS_VERIFY_INTERVAL_MS = appConfig.midtransVerifyIntervalMs;
const FRIENDLY_LOAD_ERROR =
  'Halaman pembayaran gagal dimuat. Matikan ad-blocker atau extension, lalu coba lagi.';
const FRIENDLY_POPUP_ERROR = `Jendela pembayaran Midtrans tidak muncul dalam ${POPUP_OPEN_TIMEOUT_SECONDS} detik. Matikan ad-blocker atau extension, lalu coba lagi.`;

type PayStatus = 'idle' | 'processing' | 'success' | 'failed';

function isSnapPopupVisible(): boolean {
  const iframe = document.getElementById('snap-midtrans') as HTMLIFrameElement | null;
  if (!iframe) return false;
  const style = window.getComputedStyle(iframe);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = iframe.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export default function PremiumPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [snapReady, setSnapReady] = useState(false);
  const [payStatus, setPayStatus] = useState<PayStatus>('idle');
  const [successMsg, setSuccessMsg] = useState('');
  const [progressMessage, setProgressMessage] = useState(DEFAULT_PROGRESS_MESSAGE);
  const [popupVisible, setPopupVisible] = useState(false);
  const [pendingInfo, setPendingInfo] = useState<{ orderId: string; expiresAt: string | null } | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [snapLoadAttempt, setSnapLoadAttempt] = useState(0);
  const didInitRef = useRef(false);
  const mountedRef = useRef(true);
  const payLockRef = useRef(false);
  const paymentSucceededRef = useRef(false);
  const paymentFailedRef = useRef(false);
  const pollTimerRef = useRef<number | null>(null);
  const pollOrderIdRef = useRef<string | null>(null);
  const pollDeadlineRef = useRef(0);
  const redirectTimerRef = useRef<number | null>(null);
  const popupWatchIntervalRef = useRef<number | null>(null);
  const popupOpenTimeoutRef = useRef<number | null>(null);
  const snapLoadTimerRef = useRef<number | null>(null);
  const activeHandledRef = useRef(false);

  const clearSnapLoadTimer = () => {
    if (snapLoadTimerRef.current !== null) {
      window.clearTimeout(snapLoadTimerRef.current);
      snapLoadTimerRef.current = null;
    }
  };

  const clearPopupWatch = () => {
    if (popupWatchIntervalRef.current !== null) {
      window.clearInterval(popupWatchIntervalRef.current);
      popupWatchIntervalRef.current = null;
    }
    if (popupOpenTimeoutRef.current !== null) {
      window.clearTimeout(popupOpenTimeoutRef.current);
      popupOpenTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    // Guard agar StrictMode (dev) tidak memanggil config/status dua kali.
    if (didInitRef.current) return;
    didInitRef.current = true;

    paymentsApi
      .status()
      .then((s) => {
        if (mountedRef.current) setStatus(s);
      })
      .catch(() => {
        if (mountedRef.current) setStatus(null);
      });
    paymentsApi
      .config()
      .then((cfg) => {
        if (!mountedRef.current) return;
        if (!cfg.clientKey) {
          setError('Midtrans client key belum diisi.');
          return;
        }
        const preconnectOrigins = cfg.isProduction
          ? appConfig.midtransPreconnectUrlsProduction
          : appConfig.midtransPreconnectUrlsSandbox;
        preconnectOrigins.forEach((href) => {
          const marker = `link[data-midtrans-preconnect="${href}"]`;
          if (document.head.querySelector(marker)) return;
          const link = document.createElement('link');
          link.rel = 'preconnect';
          link.href = href;
          link.setAttribute('data-midtrans-preconnect', href);
          document.head.appendChild(link);
        });
        setPaymentConfig(cfg);
      })
      .catch(() => {
        if (mountedRef.current) setError('Gagal memuat konfigurasi pembayaran.');
      });
  }, []);

  // Muat snap.js sejak halaman dibuka, dan bisa dicoba lagi tanpa reload paksa.
  useEffect(() => {
    if (!paymentConfig) return;
    let stopped = false;
    const url = paymentConfig.isProduction
      ? appConfig.midtransSnapScriptUrlProduction
      : appConfig.midtransSnapScriptUrlSandbox;

    const existingScript =
      Array.from(document.scripts).find(
        (candidate) => candidate.getAttribute('src') === url || candidate.src === url
      ) ?? null;
    let script: HTMLScriptElement;

    if (existingScript) {
      existingScript.dataset.glukainSnap = 'true';
      if (typeof window.snap?.pay === 'function') {
        setSnapReady(true);
        return;
      }
      if (existingScript.dataset.glukainSnapStatus === 'error') {
        setSnapReady(false);
        setError(FRIENDLY_LOAD_ERROR);
        return;
      }
      if (existingScript.dataset.glukainSnapStatus === 'loaded') {
        setSnapReady(false);
        setError(FRIENDLY_LOAD_ERROR);
        return;
      }
      script = existingScript;
    } else {
      script = document.createElement('script');
      script.src = url;
      script.dataset.glukainSnapStatus = 'loading';
      script.setAttribute('data-client-key', paymentConfig.clientKey);
    }

    const onLoad = () => {
      clearSnapLoadTimer();
      script.dataset.glukainSnapStatus = 'loaded';
      if (stopped || !mountedRef.current) return;
      // snapReady hanya boleh true setelah window.snap.pay benar-benar tersedia.
      if (typeof window.snap?.pay !== 'function') {
        setSnapReady(false);
        setError(FRIENDLY_LOAD_ERROR);
        return;
      }
      setError('');
      setSnapReady(true);
      console.info('[PAYMENT] snap.js siap');
    };
    const onError = () => {
      clearSnapLoadTimer();
      script.dataset.glukainSnapStatus = 'error';
      if (stopped) return;
      console.warn('[PAYMENT] snap.js gagal dimuat', { url });
      if (mountedRef.current) {
        setSnapReady(false);
        setError(FRIENDLY_LOAD_ERROR);
      }
    };

    script.dataset.glukainSnapStatus = 'loading';
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });

    if (!existingScript) {
      script.dataset.glukainSnap = 'true';
      document.body.appendChild(script);
    }

    const armSnapTimeout = (target: HTMLScriptElement) => {
      clearSnapLoadTimer();
      snapLoadTimerRef.current = window.setTimeout(() => {
        snapLoadTimerRef.current = null;
        if (stopped) return;
        target.dataset.glukainSnapStatus = 'error';
        console.warn('[PAYMENT] snap.js melewati batas waktu', { url });
        if (mountedRef.current) {
          setSnapReady(false);
          setError(FRIENDLY_LOAD_ERROR);
        }
      }, SNAP_LOAD_TIMEOUT_MS);
    };
    armSnapTimeout(script);

    return () => {
      stopped = true;
      clearSnapLoadTimer();
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };
  }, [paymentConfig, snapLoadAttempt]);

  const retrySnapLoad = () => {
    clearSnapLoadTimer();
    setSnapReady(false);
    setError('');
    document
      .querySelectorAll<HTMLScriptElement>('script[data-glukain-snap="true"]')
      .forEach((el) => el.remove());
    if (!paymentConfig) {
      window.location.reload();
      return;
    }
    setSnapLoadAttempt((attempt) => attempt + 1);
  };

  const isActive =
    status?.status === 'ACTIVE' &&
    (!status.activeUntil || new Date(status.activeUntil) > new Date());

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollOrderIdRef.current = null;
  };

  const clearRedirectTimer = () => {
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
  };

  const completePayment = () => {
    if (!mountedRef.current || activeHandledRef.current) return;
    activeHandledRef.current = true;
    stopPolling();
    clearPopupWatch();
    setPopupVisible(false);
    setPendingInfo(null);
    payLockRef.current = false;
    setError('');
    setPayStatus('success');
    setSuccessMsg('Pembayaran berhasil, fitur premium aktif');
    setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
    // Status premium lokal hanya diaktifkan setelah server mengonfirmasi ACTIVE.
    authApi.setPremium(true);
    // Sinkronkan tampilan status & profil tanpa menahan tampilan sukses/navigasi.
    void Promise.allSettled([
      paymentsApi.status().then((s) => {
        if (mountedRef.current) setStatus(s);
      }),
      authApi.refreshPremiumStatus(),
    ]);
    clearRedirectTimer();
    redirectTimerRef.current = window.setTimeout(() => {
      redirectTimerRef.current = null;
      navigate('/food');
    }, PAYMENT_SUCCESS_REDIRECT_DELAY_MS);
  };

  const checkStatusAndComplete = async (): Promise<boolean> => {
    if (!mountedRef.current) return true;
    if (activeHandledRef.current) return true;
    try {
      const s = await paymentsApi.status();
      if (!mountedRef.current) return true;
      setStatus(s);
      if (s?.status === 'ACTIVE' && (!s.activeUntil || new Date(s.activeUntil) > new Date())) {
        completePayment();
        return true;
      }
      if (s?.status === 'FAILED' || s?.status === 'EXPIRED') {
        stopPolling();
        clearPopupWatch();
        setPopupVisible(false);
        payLockRef.current = false;
        setError(
          s.status === 'EXPIRED'
            ? 'Pembayaran kedaluwarsa. Silakan buat transaksi baru.'
            : 'Pembayaran gagal. Silakan coba lagi.'
        );
        setPayStatus('failed');
        setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
      }
    } catch {
      // Gangguan jaringan sementara: lanjutkan polling sampai batas waktu.
    }
    return false;
  };

  const startPolling = (orderId: string) => {
    if (pollOrderIdRef.current === orderId && pollTimerRef.current !== null) return;
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    pollOrderIdRef.current = orderId;
    pollDeadlineRef.current = Date.now() + STATUS_POLL_TIMEOUT_MS;

    let lastVerifyAt = 0;
    const tick = async () => {
      if (pollOrderIdRef.current !== orderId) return;
      if (Date.now() > pollDeadlineRef.current) {
        stopPolling();
        clearPopupWatch();
        setPopupVisible(false);
        payLockRef.current = false;
        setPayStatus('failed');
        setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
        setError('Status pembayaran belum terkonfirmasi. Klik "Cek Status" untuk memeriksa langsung ke Midtrans.');
        return;
      }
      // Webhook Midtrans bisa saja tidak sampai (mis. server lokal tanpa URL
      // publik). Minta status langsung ke Midtrans secara berkala supaya
      // database tetap sinkron tanpa tindakan pengguna.
      if (Date.now() - lastVerifyAt >= MIDTRANS_VERIFY_INTERVAL_MS) {
        lastVerifyAt = Date.now();
        try {
          const verified = await paymentsApi.verify(orderId);
          if (verified?.status === 'ACTIVE') {
            completePayment();
            return;
          }
        } catch {
          // Gangguan sesaat: interval berikutnya akan mencoba lagi.
        }
      }
      const active = await checkStatusAndComplete();
      if (active || pollOrderIdRef.current !== orderId) return;
      pollTimerRef.current = window.setTimeout(tick, STATUS_POLL_INTERVAL_MS);
    };

    pollTimerRef.current = window.setTimeout(tick, STATUS_POLL_INTERVAL_MS);
  };

  const beginActivationSync = (orderId: string, message: string) => {
    if (activeHandledRef.current) return;
    setPayStatus('processing');
    setProgressMessage(message);
    // Polling mulai berjalan sendiri agar tetap pulih walau /verify lambat/gagal.
    startPolling(orderId);
    void paymentsApi
      .verify(orderId)
      .then((verified) => {
        if (verified?.status === 'ACTIVE') {
          completePayment();
          return;
        }
        // /verify bisa 404/PENDING sesaat sebelum webhook tiba; cek status sekali
        // lagi sekarang, tanpa menunggu interval polling berikutnya.
        void checkStatusAndComplete();
      })
      .catch(() => {
        // Webhook/polling tetap menjadi fallback.
        void checkStatusAndComplete();
      });
  };

  useEffect(() => {
    mountedRef.current = true;
    const refreshIfPolling = () => {
      if (!pollOrderIdRef.current || activeHandledRef.current) return;
      const orderId = pollOrderIdRef.current;
      // Saat pengguna kembali ke tab/halaman, langsung sinkronkan ke Midtrans.
      void paymentsApi
        .verify(orderId)
        .then((verified) => {
          if (verified?.status === 'ACTIVE') completePayment();
          else void checkStatusAndComplete();
        })
        .catch(() => {
          void checkStatusAndComplete();
        });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refreshIfPolling();
    };
    window.addEventListener('focus', refreshIfPolling);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      mountedRef.current = false;
      window.removeEventListener('focus', refreshIfPolling);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      pollOrderIdRef.current = null;
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      clearPopupWatch();
      clearSnapLoadTimer();
    };
  }, []);

  // Saat halaman dibuka dengan transaksi PENDING yang masih berlaku, tampilkan
  // kartu "Menunggu pembayaran" dan mulai sinkronisasi tanpa tindakan pengguna.
  useEffect(() => {
    if (!status || status.status !== 'PENDING' || pendingInfo) return;
    if (status.expiresAt && new Date(status.expiresAt) <= new Date()) return;
    setPendingInfo({ orderId: status.orderId, expiresAt: status.expiresAt });
    startPolling(status.orderId);
  }, [status, pendingInfo]);

  const startPopupWatch = (orderId: string, clickedAt: number) => {
    clearPopupWatch();
    const watchStartedAt = performance.now();

    const handlePopupVisible = () => {
      clearPopupWatch();
      if (!mountedRef.current) return;
      setPopupVisible(true);
      setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
      console.info('[PAYMENT] popup tampil', {
        orderId,
        msSejakKlik: Math.round(performance.now() - clickedAt),
        msSetelahSnapPay: Math.round(performance.now() - watchStartedAt),
      });
    };

    const checkPopup = () => {
      if (isSnapPopupVisible()) handlePopupVisible();
    };

    popupWatchIntervalRef.current = window.setInterval(checkPopup, POPUP_WATCH_INTERVAL_MS);
    popupOpenTimeoutRef.current = window.setTimeout(() => {
      popupOpenTimeoutRef.current = null;
      if (isSnapPopupVisible()) {
        handlePopupVisible();
        return;
      }
      clearPopupWatch();
      if (!mountedRef.current) return;
      console.warn(`[PAYMENT] popup tidak tampil dalam ${POPUP_OPEN_TIMEOUT_SECONDS} detik`, {
        orderId,
        msSejakKlik: Math.round(performance.now() - clickedAt),
      });
      try {
        window.snap?.hide?.();
      } catch {
        // Popup mungkin belum sempat dibuat.
      }
      paymentFailedRef.current = true;
      payLockRef.current = false;
      setPopupVisible(false);
      setPayStatus('failed');
      setError(FRIENDLY_POPUP_ERROR);
      setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
    }, POPUP_OPEN_TIMEOUT_MS);
    checkPopup();
  };

  const handlePay = async () => {
    if (payLockRef.current) return;
    const clickedAt = performance.now();
    payLockRef.current = true;
    setLoading(true);
    setError('');
    setSuccessMsg('');
    setPopupVisible(false);
    setPendingInfo(null);
    clearPopupWatch();
    setProgressMessage(CHECKOUT_PROGRESS_MESSAGE);
    activeHandledRef.current = false;
    paymentSucceededRef.current = false;
    paymentFailedRef.current = false;
    stopPolling();
    clearRedirectTimer();
    setPayStatus('processing');
    console.info('[PAYMENT] klik tombol bayar');

    const requestStartedAt = performance.now();
    console.info('[PAYMENT] request checkout dikirim', { amount: PRICE });
    try {
      const result = await paymentsApi.checkout(PRICE);
      if (!mountedRef.current) return;
      console.info('[PAYMENT] respons checkout diterima', {
        ms: Math.round(performance.now() - requestStartedAt),
        orderId: result.orderId,
        reused: Boolean(result.reused),
      });
      setProgressMessage(POPUP_PROGRESS_MESSAGE);
      if (!window.snap || typeof window.snap.pay !== 'function') {
        payLockRef.current = false;
        paymentFailedRef.current = true;
        setError(FRIENDLY_LOAD_ERROR);
        setPayStatus('failed');
        setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
        return;
      }

      startPopupWatch(result.orderId, clickedAt);
      console.info('[PAYMENT] snap.pay dipanggil', { orderId: result.orderId });
      window.snap.pay(result.token, {
        onSuccess: () => {
          clearPopupWatch();
          console.info('[PAYMENT] callback onSuccess', { orderId: result.orderId });
          paymentSucceededRef.current = true;
          setPopupVisible(isSnapPopupVisible());
          beginActivationSync(result.orderId, 'Memverifikasi pembayaran…');
        },
        onPending: () => {
          clearPopupWatch();
          console.info('[PAYMENT] callback onPending', { orderId: result.orderId });
          setPopupVisible(isSnapPopupVisible());
          beginActivationSync(
            result.orderId,
            'Menunggu pembayaran… Status akan diperbarui otomatis.'
          );
        },
        onError: (snapError?: unknown) => {
          clearPopupWatch();
          console.error('[PAYMENT] callback onError', snapError);
          stopPolling();
          paymentFailedRef.current = true;
          payLockRef.current = false;
          setPopupVisible(false);
          setError('Pembayaran gagal. Silakan coba lagi.');
          setPayStatus('failed');
          setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
        },
        onClose: () => {
          clearPopupWatch();
          console.info('[PAYMENT] callback onClose', { orderId: result.orderId });
          setPopupVisible(false);
          if (paymentSucceededRef.current) {
            // Verifikasi pembayaran tetap berjalan setelah popup sukses ditutup.
            return;
          }
          if (paymentFailedRef.current) {
            payLockRef.current = false;
            setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
            return;
          }
          // Popup ditutup tanpa sukses/gagal: jika order masih PENDING, tampilkan
          // kartu "Menunggu pembayaran" dan lanjut pantau status secara berkala.
          void resumePending();
        },
      });
    } catch (err: any) {
      clearPopupWatch();
      setPopupVisible(false);
      payLockRef.current = false;
      paymentFailedRef.current = true;
      stopPolling();
      const backendMessage = err?.response?.data?.error?.message;
      console.error('[PAYMENT] checkout gagal', {
        code: err?.code,
        status: err?.response?.status,
        message: err?.message,
        data: err?.response?.data,
      });
      let message = 'Gagal membuat transaksi pembayaran. Coba lagi.';
      if (err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT') {
        message = 'Permintaan pembayaran melewati batas waktu. Periksa koneksi lalu coba lagi.';
      } else if (typeof backendMessage === 'string' && backendMessage.trim()) {
        message = backendMessage;
      }
      setError(message);
      setPayStatus('failed');
      setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const resumePending = async () => {
    payLockRef.current = false;
    try {
      const s = await paymentsApi.status();
      if (!mountedRef.current) return;
      setStatus(s);
      if (s?.status === 'ACTIVE') {
        completePayment();
        return;
      }
      if (s?.status === 'PENDING') {
        setPendingInfo({ orderId: s.orderId, expiresAt: s.expiresAt });
        setPayStatus('idle');
        setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
        startPolling(s.orderId);
        return;
      }
    } catch {
      // Gangguan jaringan sesaat: pengguna tetap punya tombol untuk mencoba lagi.
    }
    if (!mountedRef.current) return;
    setPayStatus('idle');
    setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
  };

  const checkStatusNow = async () => {
    const orderId = pendingInfo?.orderId ?? pollOrderIdRef.current;
    if (!orderId || activeHandledRef.current) return;
    setCheckingStatus(true);
    try {
      const verified = await paymentsApi.verify(orderId);
      if (verified?.status === 'ACTIVE') {
        completePayment();
        return;
      }
      const s = await paymentsApi.status();
      if (!mountedRef.current) return;
      setStatus(s);
      if (s?.status === 'FAILED' || s?.status === 'EXPIRED') {
        stopPolling();
        setPendingInfo(null);
        payLockRef.current = false;
        setPayStatus('failed');
        setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
        setError(
          s.status === 'EXPIRED'
            ? 'Pembayaran kedaluwarsa. Silakan buat transaksi baru.'
            : 'Pembayaran gagal. Silakan coba lagi.'
        );
      }
    } catch {
      if (mountedRef.current) {
        setError('Gagal memeriksa status pembayaran. Periksa koneksi lalu coba lagi.');
      }
    } finally {
      if (mountedRef.current) setCheckingStatus(false);
    }
  };

  const retry = () => {
    try {
      window.snap?.hide?.();
    } catch {
      // Popup mungkin tidak aktif.
    }
    stopPolling();
    clearRedirectTimer();
    clearPopupWatch();
    setPopupVisible(false);
    setPendingInfo(null);
    payLockRef.current = false;
    paymentSucceededRef.current = false;
    paymentFailedRef.current = false;
    activeHandledRef.current = false;
    setError('');
    setPayStatus('idle');
    setSuccessMsg('');
    setProgressMessage(DEFAULT_PROGRESS_MESSAGE);
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Premium"
        subtitle="Pembayaran aman via Midtrans."
      />

      {error && (
        <div className="space-y-3">
          <div role="alert" className="flex items-start gap-2.5 rounded-control bg-danger-100 p-4 text-[14px] text-danger-600">
            <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
          {!snapReady && (
            <Button variant="secondary" icon="refresh-cw" onClick={retrySnapLoad}>
              Coba Lagi
            </Button>
          )}
        </div>
      )}

      {successMsg && (
        <div role="status" className="flex items-start gap-2.5 rounded-control bg-success-100 p-4 text-[14px] text-success-600">
          <Icon name="circle-check" size={18} className="mt-0.5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="card space-y-5">
        <div>
          <p className="text-[12px] font-medium text-neutral-500">Pilih paket</p>
          <div className="mt-2 rounded-control border-2 border-primary-600 bg-primary-600/5 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[15px] font-bold text-neutral-900">Glukain Premium</p>
                <p className="text-[13px] text-neutral-500">Akses fitur premium selama {PLAN_DAYS} hari.</p>
              </div>
              <p className="text-[20px] font-bold text-primary-600">
                Rp {PRICE.toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        </div>


        <div className="rounded-control bg-surface-50 p-4 text-[13px] text-neutral-700">
          <p className="font-semibold">Status langganan:</p>
          <p>{status ? status.status : 'Belum ada langganan'}</p>
          {status?.activeUntil && (
            <p className="mt-1 text-neutral-500">
              Aktif sampai {new Date(status.activeUntil).toLocaleDateString('id-ID')}
            </p>
          )}
        </div>

        {pendingInfo && payStatus !== 'success' && (
          <div className="space-y-3 rounded-control bg-warning-100 p-4">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-neutral-900">
              <Icon name="clock-3" size={16} />
              Menunggu pembayaran
            </div>
            <div className="space-y-1 text-[13px] text-neutral-700">
              <p>
                Nomor order: <span className="font-mono">{pendingInfo.orderId}</span>
              </p>
              {pendingInfo.expiresAt && (
                <p>Batas waktu bayar: {new Date(pendingInfo.expiresAt).toLocaleString('id-ID')}</p>
              )}
              <p className="text-[12px] text-neutral-500">
                Selesaikan pembayaran di popup Midtrans. Status di halaman ini diperbarui otomatis.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                icon="refresh-cw"
                loading={checkingStatus}
                onClick={() => void checkStatusNow()}
              >
                Cek Status
              </Button>
              <Button
                icon="circle-check"
                disabled={!snapReady || payStatus === 'processing'}
                onClick={() => void handlePay()}
              >
                Lanjutkan Pembayaran
              </Button>
            </div>
          </div>
        )}

        {payStatus === 'processing' && !popupVisible && (
          <div className="space-y-1 text-[14px] text-neutral-600">
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
              {progressMessage}
            </div>
            <p className="text-[12px] text-neutral-500">
              {progressMessage === POPUP_PROGRESS_MESSAGE
                ? 'Halaman Midtrans bisa memerlukan beberapa detik saat pertama dimuat. Jangan klik berulang.'
                : 'Status pembayaran akan diperbarui otomatis.'}
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            icon="circle-check"
            onClick={(event) => {
              // Kunci tombol pada DOM seketika, sebelum request checkout dikirim.
              event.currentTarget.disabled = true;
              void handlePay();
            }}
            disabled={isActive || !snapReady || payStatus === 'processing' || payStatus === 'success'}
            loading={loading || payStatus === 'processing'}
          >
            {isActive
              ? 'Sudah aktif'
              : payStatus === 'success'
              ? 'Berhasil'
              : 'Bayar dengan Midtrans'}
          </Button>

          {payStatus === 'failed' && (
            <Button variant="secondary" icon="refresh-cw" onClick={retry}>
              Coba Lagi
            </Button>
          )}
        </div>

        {!snapReady && !error && (
          <p className="text-[12px] text-neutral-500">Memuat Snap…</p>
        )}
      </div>
    </div>
  );
}
