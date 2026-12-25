import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { documentsApi, Document } from '../api/documents';
import { appConfig } from '../config';
import InfoAlert from '../components/InfoAlert';
import PageHeading from '../components/PageHeading';
import PageBreadcrumb from '../components/PageBreadcrumb';
import Button from '../components/Button';
import { Icon } from '../components/icons';
import { fileTypeLabel, formatBytes, formatDateTime } from '../lib/format';

const STEPS = [
  { title: 'Mengunggah', description: 'Selesai' },
  { title: 'Membaca dokumen', description: 'Sedang berlangsung…' },
  { title: 'Menyiapkan analisis', description: 'Setelah nilai Anda dikonfirmasi' },
  { title: 'Menyusun rekomendasi', description: 'Setelah nilai Anda dikonfirmasi' },
];

export default function ProcessingPage() {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<Document | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Polling dipakai bersama oleh pemuatan awal dan "Coba lagi" (satu tempat).
  // 404 (dokumen tidak ada/bukan milik pengguna) menghentikan polling dan
  // menampilkan pesan jelas, bukan spinner tanpa akhir.
  const startPolling = useCallback(() => {
    if (!documentId || intervalRef.current) return;
    intervalRef.current = setInterval(async () => {
      try {
        const data = await documentsApi.get(documentId);
        setDoc(data);
        if (data.status === 'EXTRACTED' || data.status === 'CONFIRMED') {
          stopPolling();
          setTimeout(() => navigate(`/confirm/${documentId}`), 400);
        } else if (data.status === 'FAILED' || data.status === 'UNRECOGNIZED') {
          stopPolling();
        }
      } catch (err: any) {
        if (err?.response?.status === 404) {
          stopPolling();
          setNotFound(true);
        }
      }
    }, appConfig.documentPollIntervalMs);
  }, [documentId, navigate, stopPolling]);

  useEffect(() => {
    if (!documentId) return;
    setNotFound(false);
    let cancelled = false;

    void (async () => {
      try {
        const data = await documentsApi.get(documentId);
        if (cancelled) return;
        setDoc(data);
        if (data.status === 'EXTRACTED' || data.status === 'CONFIRMED') {
          setTimeout(() => navigate(`/confirm/${documentId}`), 400);
          return;
        }
        if (data.status === 'FAILED' || data.status === 'UNRECOGNIZED') return;
      } catch (err: any) {
        if (cancelled) return;
        if (err?.response?.status === 404) {
          setNotFound(true);
          return;
        }
        console.error(err);
      }
      if (!cancelled) startPolling();
    })();

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [documentId, navigate, startPolling, stopPolling]);

  const handleRetry = async () => {
    if (!documentId) return;
    setIsRetrying(true);
    try {
      await documentsApi.retry(documentId);
      setDoc((current) => (current ? { ...current, status: 'PROCESSING' } : current));
      startPolling();
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsRetrying(false);
    }
  };

  if (notFound) {
    return (
      <div className="space-y-6">
        <PageBreadcrumb
          backTo="/upload"
          crumbs={[{ label: 'Beranda', to: '/dashboard' }, { label: 'Unggah', to: '/upload' }, { label: 'Pemrosesan Dokumen' }]}
        />
        <PageHeading
          title="Dokumen tidak ditemukan"
          subtitle="Dokumen ini tidak ada, bukan milik akun Anda, atau tautannya tidak valid."
        />
        <Button variant="secondary" onClick={() => navigate('/upload')}>
          Kembali ke unggah
        </Button>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="space-y-6">
        <PageBreadcrumb backTo="/upload" crumbs={[{ label: 'Beranda', to: '/dashboard' }, { label: 'Unggah', to: '/upload' }, { label: 'Pemrosesan Dokumen' }]} />
        <PageHeading
          title="Dokumen sedang dibaca"
          subtitle="Kami sedang mengekstrak angka dari dokumen Anda."
        />
        <div className="grid place-items-center py-20">
          <Icon name="loader-circle" size={28} className="animate-spin text-primary-600" />
        </div>
      </div>
    );
  }

  const isFailed = doc.status === 'FAILED';
  const isUnrecognized = doc.status === 'UNRECOGNIZED';

  if (isFailed || isUnrecognized) {
    return (
      <div className="space-y-6">
        <PageBreadcrumb backTo="/upload" crumbs={[{ label: 'Beranda', to: '/dashboard' }, { label: 'Unggah', to: '/upload' }, { label: 'Pemrosesan Dokumen' }]} />
        <PageHeading
          title={isFailed ? 'Dokumen gagal dibaca' : 'Dokumen tidak dikenali'}
          subtitle={
            isFailed
              ? 'Terjadi kendala saat membaca dokumen. Coba lagi atau unggah ulang.'
              : 'Tidak ada nilai medis yang terbaca. Coba foto yang lebih jelas.'
          }
        />

        <section className="card space-y-5">
          <div className="flex items-center gap-3 border-b border-neutral-500/10 pb-4">
            <span
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-control ${
                isFailed ? 'bg-danger-100 text-danger-600' : 'bg-warning-100 text-neutral-900'
              }`}
            >
              <Icon name={isFailed ? 'triangle-alert' : 'focus'} size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-neutral-900">
                {doc.originalName}
              </p>
              <p className="text-[12px] text-neutral-500">
                {fileTypeLabel(doc.mimeType)}, {formatBytes(doc.sizeBytes)}, diunggah{' '}
                {formatDateTime(doc.uploadedAt)}
              </p>
            </div>
          </div>

          <p className="text-[14px] leading-6 text-neutral-500">
            {isFailed
              ? doc.errorMessage || 'Ekstraksi gagal. Pastikan berkas tidak rusak lalu coba lagi.'
              : 'Pastikan seluruh halaman terlihat, tidak buram, dan nama pemeriksaan beserta satuannya tidak terpotong.'}
          </p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button icon="refresh-cw" onClick={handleRetry} loading={isRetrying} fullWidth={false}>
              Coba lagi
            </Button>
            <Button variant="secondary" onClick={() => navigate('/upload')} fullWidth={false}>
              Unggah ulang
            </Button>
          </div>
        </section>

        <InfoAlert title="Konfirmasi Anda selalu lebih dahulu">
          Fase kondisi Anda tidak dianalisis tanpa persetujuan Anda di layar konfirmasi nilai.
        </InfoAlert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Dokumen sedang dibaca"
        subtitle="Kami sedang mengekstrak angka. Ini biasanya kurang dari 10 detik."
      />

      <section className="card space-y-5">
        <div className="flex items-center gap-3 rounded-control bg-surface-50 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-white text-neutral-500">
            <Icon name="file-text" size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-semibold text-neutral-900">
              {doc.originalName}
            </p>
            <p className="text-[12px] text-neutral-500">
              {formatBytes(doc.sizeBytes)}, diunggah {formatDateTime(doc.uploadedAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Icon name="loader-circle" size={22} className="shrink-0 animate-spin text-primary-600" />
          <p className="text-[14px] font-semibold text-neutral-900">
            Membaca angka pada dokumen…
          </p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-pill bg-surface-50">
          <div className="h-full w-1/2 animate-pulse rounded-pill bg-primary-600/70" />
        </div>

        <ol className="space-y-4 pt-1">
          {STEPS.map((step, index) => {
            const isDone = index === 0;
            const isActive = index === 1;

            return (
              <li key={step.title} className="flex items-center gap-3">
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-pill text-[12px] font-bold ${
                    isDone || isActive
                      ? 'bg-primary-600 text-white'
                      : 'bg-surface-50 text-neutral-500'
                  }`}
                >
                  {isDone ? (
                    <Icon name="check" size={16} />
                  ) : isActive ? (
                    <Icon name="loader-circle" size={16} className="animate-spin" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="min-w-0">
                  <span
                    className={`block text-[14px] font-semibold ${
                      isDone || isActive ? 'text-neutral-900' : 'text-neutral-500'
                    }`}
                  >
                    {step.title}
                  </span>
                  <span className="block text-[12px] text-neutral-500">{step.description}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <InfoAlert title="Konfirmasi Anda selalu lebih dahulu">
        Setelah pembacaan selesai, Anda akan memeriksa angka di layar konfirmasi. Analisis kondisi
        dan rekomendasi hanya dibuat setelah Anda menekan Simpan &amp; Analisis.
      </InfoAlert>

      <Button variant="secondary" onClick={() => navigate('/dashboard')}>
        Kembali ke beranda
      </Button>
    </div>
  );
}
