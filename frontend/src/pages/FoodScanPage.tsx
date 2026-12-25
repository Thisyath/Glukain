import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { foodApi, type FoodAnalysis, type FoodVerdict } from '../api/food';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import InfoAlert from '../components/InfoAlert';
import ConfirmDialog from '../components/ConfirmDialog';
import Button from '../components/Button';
import { Icon, type IconName } from '../components/icons';
import { formatDateTime, formatNumber } from '../lib/format';

const VERDICT: Record<FoodVerdict, { label: string; className: string; icon: IconName; tone: string }> = {
  SAFE: {
    label: 'Cukup aman',
    className: 'badge-success',
    icon: 'circle-check',
    tone: 'bg-success-100 text-success-600',
  },
  RISKY: {
    label: 'Perlu hati-hati',
    className: 'badge-danger',
    icon: 'triangle-alert',
    tone: 'bg-danger-100 text-danger-600',
  },
  UNRECOGNIZED: {
    label: 'Belum dikenali',
    className: 'badge-neutral',
    icon: 'info',
    tone: 'bg-surface-50 text-neutral-500',
  },
};

export default function FoodScanPage() {
  const navigate = useNavigate();
  const currentUser = useCurrentUser();
  const [isPremium, setIsPremium] = useState<boolean | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [result, setResult] = useState<FoodAnalysis | null>(null);
  const [history, setHistory] = useState<FoodAnalysis[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    authApi
      .getProfile()
      .then((p) => {
        if (active) setIsPremium(Boolean(p.isPremium));
      })
      .catch(() => {
        if (active) setIsPremium(false);
      });

    const onAuthChanged = () => {
      authApi
        .getProfile()
        .then((p) => {
          if (active) setIsPremium(Boolean(p.isPremium));
        })
        .catch(() => {
          if (active) setIsPremium(false);
        });
    };
    window.addEventListener('auth-changed', onAuthChanged);

    foodApi
      .list(appConfig.foodHistoryLimit)
      .then((rows) => {
        if (active) setHistory(rows.slice(0, appConfig.foodHistoryLimit));
      })
      .catch(() => {
        /* riwayat opsional, diamkan bila gagal */
      });

    return () => {
      active = false;
      window.removeEventListener('auth-changed', onAuthChanged);
    };
  }, []);

  useEffect(() => {
    if (currentUser?.isPremium) setIsPremium(true);
  }, [currentUser?.isPremium]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const pickPhoto = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Pilih berkas foto (JPG, PNG, atau WEBP).');
      return;
    }
    if (file.size > appConfig.maxUploadSizeMb * 1024 * 1024) {
      setError(`Ukuran foto maksimal ${appConfig.maxUploadSizeMb} MB.`);
      return;
    }

    setError('');
    setResult(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const analyze = async () => {
    if (!photo) return;
    setAnalyzing(true);
    setError('');
    try {
      const analysis = await foodApi.analyze(photo);
      setResult(analysis);
      setHistory((current) => [analysis, ...current].slice(0, appConfig.foodHistoryLimit));
    } catch (err: any) {
      setError(
        err?.response?.data?.error?.message ??
          'Foto gagal dianalisis. Periksa koneksi lalu coba lagi.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhoto(null);
    setPreviewUrl('');
    setResult(null);
    setError('');
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (uploadInputRef.current) uploadInputRef.current.value = '';
  };

  const deleteHistoryItem = async (id: string) => {
    try {
      await foodApi.delete(id);
      setHistory((current) => current.filter((item) => item.id !== id));
    } catch {
      setError('Riwayat gagal dihapus.');
    }
  };

  const clearHistory = async () => {
    setClearing(true);
    try {
      await foodApi.clear();
      setHistory([]);
    } catch {
      setError('Riwayat gagal dihapus.');
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  };

  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Kamera tidak didukung di browser ini.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setCameraError('Gagal mengakses kamera. Izinkan akses kamera di browser.');
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' });
        closeCamera();
        pickPhoto(file);
      },
      'image/jpeg',
      0.92
    );
  };

  useEffect(() => {
    if (cameraOpen && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
    return () => {
      // cleanup only on unmount
    };
  }, [cameraOpen]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  if (isPremium === null) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
      </div>
    );
  }

  if (!isPremium) {
    return (
      <div className="space-y-6">
        <PageHeading
          title="Cek makanan"
          subtitle="Fitur ini khusus pengguna Premium."
        />

        <section className="card space-y-6 overflow-hidden text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-[22px] bg-primary-600/10 text-primary-600">
            <Icon name="lock" size={36} />
          </span>
          <div className="space-y-2">
            <h2 className="text-[22px] font-bold text-neutral-900">Fitur Premium: Cek Makanan</h2>
            <p className="mx-auto max-w-md text-[14px] leading-6 text-neutral-500">
              Analisis foto makanan dengan AI untuk memperkirakan kandungan gula dan karbohidrat,
              lengkap dengan riwayat pemeriksaan Anda.
            </p>
          </div>

          <ul className="mx-auto max-w-sm space-y-2 text-left">
            {[
              'Analisis foto makanan dengan AI',
              'Perkiraan gula dan karbohidrat per porsi',
              'Riwayat cek makanan tersimpan',
              'Rekomendasi aman atau perlu hati-hati',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2.5 text-[14px] text-neutral-700">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-success-100 text-success-600">
                  <Icon name="check" size={14} />
                </span>
                {item}
              </li>
            ))}
          </ul>

          {/* Pratinjau hasil scan dengan efek blur */}
          <div className="relative mx-auto max-w-sm overflow-hidden rounded-card border border-neutral-500/10 bg-surface-50 p-4 blur-sm select-none pointer-events-none">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-control bg-primary-600/10 text-primary-600">
                <Icon name="scan-line" size={22} />
              </span>
              <div className="text-left">
                <p className="text-[14px] font-semibold text-neutral-900">Nasi goreng</p>
                <p className="text-[12px] text-neutral-500">Perkiraan gula 12 g · karbo 45 g</p>
              </div>
              <span className="ml-auto rounded-pill bg-success-100 px-2 py-0.5 text-[11px] font-bold text-success-600">
                Cukup aman
              </span>
            </div>
          </div>

          <Button fullWidth={false} icon="crown" onClick={() => navigate('/premium')}>
            Upgrade ke Premium
          </Button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Cek makanan"
        subtitle="Unggah foto makanan untuk melihat perkiraan gula dan karbohidratnya."
      />

      {error && (
        <InfoAlert title="Tidak bisa diproses" icon="triangle-alert">
          {error}
        </InfoAlert>
      )}

      <section className="card">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(event) => pickPhoto(event.target.files?.[0])}
        />
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => pickPhoto(event.target.files?.[0])}
        />

        {!photo ? (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-[18px] bg-primary-600/10 text-primary-600">
              <Icon name="camera" size={28} />
            </span>
            <div className="max-w-sm space-y-1.5">
              <h2 className="text-[18px] font-bold text-neutral-900">Foto makanan Anda</h2>
              <p className="text-[14px] leading-6 text-neutral-500">
                Ambil dari jarak dekat dengan cahaya cukup. Satu foto berisi satu porsi.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button fullWidth={false} icon="camera" onClick={openCamera}>
                Ambil foto
              </Button>
              <Button variant="secondary" fullWidth={false} icon="folder-open" onClick={() => uploadInputRef.current?.click()}>
                Unggah foto
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-card bg-surface-50">
              <img
                src={previewUrl}
                alt="Pratinjau makanan"
                className="max-h-[320px] w-full object-contain"
              />
            </div>

            <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
              <Button icon="sparkles" loading={analyzing} onClick={analyze} className="sm:max-w-[240px]">
                {analyzing ? 'Menganalisis…' : 'Analisis foto'}
              </Button>
              <Button variant="secondary" icon="x" onClick={reset} className="sm:max-w-[180px]">
                Ganti foto
              </Button>
            </div>
          </div>
        )}
      </section>

      {result && (
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-neutral-500">Hasil perkiraan</p>
              <h2 className="mt-1 text-[18px] font-bold text-neutral-900">
                {result.foodName ?? 'Makanan tidak dikenali'}
              </h2>
            </div>
            <span className={VERDICT[result.verdict].className}>
              <Icon name={VERDICT[result.verdict].icon} size={12} />
              {VERDICT[result.verdict].label}
            </span>
          </div>

          {result.verdict !== 'UNRECOGNIZED' ? (
            <div className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-control border border-neutral-500/10 p-4">
                <p className="text-[12px] text-neutral-500">Perkiraan gula</p>
                <p className="mt-1 text-[24px] font-bold leading-none text-neutral-900">
                  {formatNumber(result.estSugarG)}{' '}
                  <span className="text-[12px] font-medium text-neutral-500">g</span>
                </p>
              </div>
              <div className="rounded-control border border-neutral-500/10 p-4">
                <p className="text-[12px] text-neutral-500">Perkiraan karbohidrat</p>
                <p className="mt-1 text-[24px] font-bold leading-none text-neutral-900">
                  {formatNumber(result.estCarbG)}{' '}
                  <span className="text-[12px] font-medium text-neutral-500">g</span>
                </p>
              </div>
            </div>
          ) : null}

          {result.reason && (
            <p className="mt-4 text-[14px] leading-6 text-neutral-500">{result.reason}</p>
          )}
        </section>
      )}

      <section className="card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold text-neutral-900">Pemeriksaan terakhir</h2>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-neutral-500/20 px-3 text-[13px] font-semibold text-neutral-500 transition-colors hover:border-danger-600/40 hover:text-danger-600"
            >
              <Icon name="trash-2" size={15} />
              Hapus semua
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="mt-3 text-[14px] text-neutral-500">
            Belum ada foto yang dianalisis.
          </p>
        ) : (
          <ul className="mt-4 space-y-1">
            {history.map((item) => {
              const verdict = VERDICT[item.verdict];
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-3 border-b border-neutral-500/10 py-3 last:border-none last:pb-0"
                >
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-control ${verdict.tone}`}
                  >
                    <Icon name={verdict.icon} size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-neutral-900">
                      {item.foodName ?? 'Belum dikenali'}
                    </p>
                    <p className="text-[12px] text-neutral-500">
                      {formatDateTime(item.createdAt)}
                      {item.verdict !== 'UNRECOGNIZED' &&
                        `, ${formatNumber(item.estSugarG)} g gula, ${formatNumber(
                          item.estCarbG
                        )} g karbo`}
                    </p>
                  </div>
                  <span className={verdict.className}>{verdict.label}</span>
                  <button
                    type="button"
                    onClick={() => deleteHistoryItem(item.id)}
                    className="shrink-0 rounded-control p-2 text-neutral-500 transition-colors hover:bg-surface-50 hover:text-danger-600"
                    aria-label="Hapus riwayat"
                    title="Hapus"
                  >
                    <Icon name="trash-2" size={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <InfoAlert title="Perkiraan, bukan nilai pasti" icon="info">
        Angka di halaman ini adalah perkiraan dari foto. Porsi, cara masak, dan bahan tambahan bisa
        mengubah kandungan gula dan karbohidrat sebenarnya.
      </InfoAlert>

      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-card bg-white p-4">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="aspect-video w-full rounded-control bg-black"
            />
            <canvas ref={canvasRef} className="hidden" />
            {cameraError && (
              <p className="mt-2 text-[13px] font-medium text-danger-600">{cameraError}</p>
            )}
            <div className="mt-4 flex gap-2">
              <Button onClick={capturePhoto}>Ambil foto</Button>
              <Button variant="secondary" onClick={closeCamera}>
                Batal
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Hapus semua riwayat"
        message="Hapus seluruh riwayat cek makanan?"
        confirmLabel="Hapus"
        danger
        loading={clearing}
        onConfirm={clearHistory}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
