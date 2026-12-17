import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeading from '../components/PageHeading';
import Button from '../components/Button';
import { Icon } from '../components/icons';
import { paymentsApi } from '../api/payments';
import { authApi } from '../api/auth';

declare global {
  interface Window {
    snap?: { pay: (token: string, options: any) => void };
  }
}

const PRICE = 49000;
const PLAN_DAYS = 30;

type PayStatus = 'idle' | 'processing' | 'success' | 'failed';

const METHODS = [
  { id: 'card', label: 'Kartu kredit/debit', icon: 'credit-card' as const },
  { id: 'bank', label: 'Transfer bank', icon: 'landmark' as const },
  { id: 'wallet', label: 'E-wallet', icon: 'wallet' as const },
];

export default function PremiumPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [snapReady, setSnapReady] = useState(false);
  const [payStatus, setPayStatus] = useState<PayStatus>('idle');
  const [method, setMethod] = useState('card');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    paymentsApi.status().then(setStatus).catch(() => setStatus(null));
    paymentsApi.config().then((cfg) => {
      if (!cfg.clientKey) {
        setError('Midtrans client key belum diisi.');
        return;
      }
      const url = cfg.isProduction
        ? 'https://app.midtrans.com/snap/snap.js'
        : 'https://app.sandbox.midtrans.com/snap/snap.js';
      if (document.querySelector(`script[src="${url}"]`)) {
        setSnapReady(true);
        return;
      }
      const script = document.createElement('script');
      script.src = url;
      script.setAttribute('data-client-key', cfg.clientKey);
      script.onload = () => setSnapReady(true);
      script.onerror = () => setError('Gagal memuat Snap.');
      document.body.appendChild(script);
    }).catch(() => setError('Gagal memuat konfigurasi pembayaran.'));
  }, []);

  const isActive =
    status?.status === 'ACTIVE' &&
    (!status.activeUntil || new Date(status.activeUntil) > new Date());

  const handlePay = async () => {
    setLoading(true);
    setError('');
    setPayStatus('processing');
    try {
      const result = await paymentsApi.checkout(PRICE);
      if (!window.snap) {
        setError('Snap belum siap. Coba lagi.');
        setPayStatus('failed');
        return;
      }
      window.snap.pay(result.token, {
        onSuccess: async () => {
          try { await paymentsApi.verify(result.orderId); } catch {}
          const s = await paymentsApi.status();
          setStatus(s);
          setPayStatus('success');
          setSuccessMsg('Pembayaran berhasil, fitur premium aktif');
          authApi.setPremium(true);
          await authApi.refreshPremiumStatus();
          setTimeout(() => navigate('/food'), 1500);
        },
        onPending: async () => {
          try { await paymentsApi.verify(result.orderId); } catch {}
          const s = await paymentsApi.status();
          setStatus(s);
          if (s?.status === 'ACTIVE') {
            setPayStatus('success');
            setSuccessMsg('Pembayaran berhasil, fitur premium aktif');
            authApi.setPremium(true);
            await authApi.refreshPremiumStatus();
            setTimeout(() => navigate('/food'), 1500);
          } else {
            setPayStatus('idle');
          }
        },
        onError: () => {
          setError('Pembayaran gagal. Coba lagi.');
          setPayStatus('failed');
        },
        onClose: () => {
          // Jika belum sukses, kembalikan ke idle.
          setPayStatus((prev) => (prev === 'processing' ? 'idle' : prev));
        },
      });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Gagal membuat transaksi.');
      setPayStatus('failed');
    } finally {
      setLoading(false);
    }
  };

  const retry = () => {
    setError('');
    setPayStatus('idle');
    setSuccessMsg('');
  };

  return (
    <div className="space-y-6">
      <PageHeading
        title="Premium"
        subtitle="Pembayaran simulasi Midtrans Sandbox — bukan transaksi nyata."
      />

      <div className="rounded-control border border-warning-500/30 bg-warning-500/10 p-4 text-[13px] font-semibold text-warning-600">
        Mode Simulasi / Sandbox — tidak ada uang sungguhan yang dipotong.
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-control bg-danger-100 p-4 text-[14px] text-danger-600">
          <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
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

        <div>
          <p className="text-[12px] font-medium text-neutral-500">Metode pembayaran</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {METHODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMethod(m.id)}
                className={`flex items-center gap-2 rounded-control border px-3 py-3 text-[14px] font-semibold transition-colors ${
                  method === m.id
                    ? 'border-primary-600 bg-primary-600/5 text-primary-600'
                    : 'border-neutral-500/20 bg-white text-neutral-700 hover:border-primary-600/40'
                }`}
              >
                <Icon name={m.icon} size={18} />
                {m.label}
              </button>
            ))}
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

        {payStatus === 'processing' && (
          <div className="flex items-center gap-2 text-[14px] text-neutral-600">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
            Memproses pembayaran…
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            icon="circle-check"
            onClick={handlePay}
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