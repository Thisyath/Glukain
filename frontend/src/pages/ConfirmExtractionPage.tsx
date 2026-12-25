import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  documentsApi,
  Document,
  DocumentFilePreview,
  ExtractionValues,
} from '../api/documents';
import { appConfig } from '../config';
import InfoAlert from '../components/InfoAlert';
import PageHeading from '../components/PageHeading';
import PageBreadcrumb from '../components/PageBreadcrumb';
import Button from '../components/Button';
import ConfirmDialog from '../components/ConfirmDialog';
import { Icon, type IconName } from '../components/icons';
import {
  formatDate,
  formatNumber,
  toDateInputValue,
  todayDateInputValue,
} from '../lib/format';

type FieldKey = keyof ExtractionValues;
type FormState = Record<FieldKey, string>;

interface ConfirmResult {
  phase: { code: string; label: string; reason: string[] };
  recommendation: { diet: string; activity: string; medicationNote?: string | null } | null;
  alert: { message: string } | null;
  disclaimer: string;
}

const EMPTY_FORM: FormState = {
  hba1c: '',
  fastingGlucose: '',
  randomGlucose: '',
  totalCholesterol: '',
  ldl: '',
  hdl: '',
  triglyceride: '',
  systolic: '',
  diastolic: '',
  weightKg: '',
};

interface FieldMeta {
  key: FieldKey;
  label: string;
  /** Nilai bulat (schema backend memakai .int()). */
  integer?: boolean;
  optional?: boolean;
  /** Catatan kecil di bawah kolom. */
  help?: string;
}

/** Susunan kolom: tiap baris berisi 1 atau 2 kolom. */
const FIELD_ROWS: FieldMeta[][] = [
  [
    { key: 'hba1c', label: 'HbA1c (%)' },
    { key: 'fastingGlucose', label: 'Gula darah puasa (mg/dL)', integer: true },
  ],
  [{ key: 'randomGlucose', label: 'Gula darah sewaktu (mg/dL)', integer: true }],
  [{ key: 'totalCholesterol', label: 'Kolesterol total (mg/dL)', integer: true }],
  [
    { key: 'ldl', label: 'LDL (mg/dL)', integer: true },
    { key: 'hdl', label: 'HDL (mg/dL)', integer: true },
  ],
  [{ key: 'triglyceride', label: 'Trigliserida (mg/dL)', integer: true }],
  [
    { key: 'systolic', label: 'Tensi sistolik (mmHg)', integer: true },
    { key: 'diastolic', label: 'Tensi diastolik (mmHg)', integer: true },
  ],
  [
    {
      key: 'weightKg',
      label: 'Berat badan (kg) — opsional',
      optional: true,
      help: 'Hasil bacaan dokumen (OCR); periksa kembali sebelum menyimpan.',
    },
  ],
];

const PHASE_BADGE: Record<string, { className: string; icon: IconName }> = {
  CONTROLLED: { className: 'bg-success-100 text-success-600', icon: 'circle-check' },
  NEEDS_ATTENTION: { className: 'bg-warning-100 text-neutral-900', icon: 'clock-3' },
  HIGH_RISK: { className: 'bg-danger-100 text-danger-600', icon: 'triangle-alert' },
  UNDETERMINED: { className: 'bg-surface-50 text-neutral-500', icon: 'info' },
};

const PHASE_HEADLINE: Record<string, string> = {
  CONTROLLED: 'Kondisi Anda terkontrol baik.',
  NEEDS_ATTENTION: 'Perlu perhatian, dengan langkah yang terarah.',
  HIGH_RISK: 'Perlu perhatian segera bersama dokter.',
  UNDETERMINED: 'Data belum cukup untuk menentukan fase.',
};

export default function ConfirmExtractionPage() {
  const { documentId } = useParams();
  const navigate = useNavigate();

  const [doc, setDoc] = useState<Document | null>(null);
  const [values, setValues] = useState<FormState>(EMPTY_FORM);
  const [checkupDate, setCheckupDate] = useState('');
  const [filePreview, setFilePreview] = useState<DocumentFilePreview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<string | null>(null);
  const initialRef = useRef<{ values: FormState; checkupDate: string } | null>(null);

  const previewRef = useRef<DocumentFilePreview | null>(null);
  const populatedRef = useRef(false);
  const userEditedRef = useRef(false);

  // Muat dokumen + nilai hasil ekstraksi. Polling berurutan selama status PROCESSING
  // agar respons lama tidak menimpa data yang lebih baru.
  useEffect(() => {
    if (!documentId) return;

    populatedRef.current = false;
    userEditedRef.current = false;
    initialRef.current = null;
    setDoc(null);
    setValues(EMPTY_FORM);
    setCheckupDate('');
    setResult(null);
    setError('');

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const fetchDocument = async () => {
      try {
        const data = await documentsApi.get(documentId);
        if (cancelled) return;
        setDoc(data);

        // Isi nilai dari server selama pengguna belum mengedit manual.
        if (data.extraction && !userEditedRef.current) {
          const extracted = data.extraction.values;
          const serverValues = extracted
            ? (Object.fromEntries(
                Object.entries(EMPTY_FORM).map(([key]) => [
                  key,
                  extracted[key as FieldKey] !== null && extracted[key as FieldKey] !== undefined
                    ? String(extracted[key as FieldKey])
                    : '',
                ])
              ) as FormState)
            : EMPTY_FORM;
          const serverCheckupDate = data.checkupDate
            ? toDateInputValue(data.checkupDate)
            : todayDateInputValue();

          if (!initialRef.current) {
            initialRef.current = { values: serverValues, checkupDate: serverCheckupDate };
          }

          let nextValues = serverValues;
          let nextCheckupDate = serverCheckupDate;
          if (!populatedRef.current) {
            try {
              const draftRaw = sessionStorage.getItem(`confirm-draft-${documentId}`);
              if (draftRaw) {
                const draft = JSON.parse(draftRaw);
                const hasContent =
                  draft?.values &&
                  Object.values(draft.values).some((v: any) => String(v ?? '').trim() !== '');
                if (hasContent) {
                  nextValues = draft.values;
                  if (draft?.checkupDate) nextCheckupDate = draft.checkupDate;
                }
              }
            } catch {
              /* abaikan draft rusak */
            }
            populatedRef.current = true;
          }

          setValues(nextValues);
          setCheckupDate(nextCheckupDate);
        }

        // Lanjutkan polling hanya selama dokumen masih diproses.
        if (data.status === 'PROCESSING') {
          timer = setTimeout(fetchDocument, appConfig.confirmPollIntervalMs);
        }
      } catch (err: any) {
        if (cancelled) return;
        setError(err?.response?.data?.error?.message || 'Gagal memuat dokumen.');
      }
    };

    void fetchDocument();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [documentId]);

  // Pratinjau dokumen sumber (berkas milik pengguna, diambil sebagai blob).
  // Dokumen input manual tidak punya berkas fisik, jadi tidak perlu diambil.
  useEffect(() => {
    setFilePreview(null);
    if (!documentId || !doc || doc.isManual) return;
    let cancelled = false;

    void documentsApi
      .filePreview(documentId)
      .then((preview) => {
        if (cancelled) {
          preview.revoke();
          return;
        }
        previewRef.current = preview;
        setFilePreview(preview);
      })
      .catch(() => {
        if (!cancelled) setFilePreview(null);
      });

    return () => {
      cancelled = true;
      previewRef.current?.revoke();
      previewRef.current = null;
    };
  }, [documentId, doc?.isManual]);

  const openPreview = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPreviewOpen(true);
  };

  const closePreview = () => {
    setPreviewOpen(false);
  };

  const zoomIn = () => setZoom((value) => Math.min(4, value + 0.25));
  const zoomOut = () => setZoom((value) => Math.max(0.5, value - 0.25));
  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: any) => {
    setIsDragging(true);
    dragStart.current = { x: event.clientX - pan.x, y: event.clientY - pan.y };
  };
  const handlePointerMove = (event: any) => {
    if (!isDragging) return;
    setPan({ x: event.clientX - dragStart.current.x, y: event.clientY - dragStart.current.y });
  };
  const handlePointerUp = () => setIsDragging(false);

  const updateValue = (key: FieldKey, value: string) => {
    userEditedRef.current = true;
    setValues((current) => ({ ...current, [key]: value }));
  };

  useEffect(() => {
    if (!documentId || !initialRef.current) return;
    try {
      sessionStorage.setItem(
        `confirm-draft-${documentId}`,
        JSON.stringify({ values, checkupDate })
      );
    } catch {
      /* abaikan */
    }
  }, [values, checkupDate, documentId]);

  const isDirty =
    !!initialRef.current &&
    (JSON.stringify(values) !== JSON.stringify(initialRef.current.values) ||
      checkupDate !== initialRef.current.checkupDate);

  const requestNavigate = (target: string) => {
    if (isDirty) {
      setPendingTarget(target);
      setConfirmLeave(true);
    } else {
      navigate(target);
    }
  };
  const handleBack = () => requestNavigate('/upload');

  const handleRetryExtraction = async () => {
    if (!documentId) return;
    setIsLoading(true);
    setError('');
    try {
      await documentsApi.retry(documentId);
      sessionStorage.removeItem(`confirm-draft-${documentId}`);
      navigate(`/processing/${documentId}`);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Gagal memulai ulang ekstraksi.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!documentId) return;

    const numericValues: ExtractionValues = {};
    (Object.keys(values) as FieldKey[]).forEach((key) => {
      const raw = values[key].trim();
      if (raw === '') return;
      const parsed = Number(raw.replace(',', '.'));
      if (!Number.isNaN(parsed)) numericValues[key] = parsed;
    });

    if (Object.keys(numericValues).length === 0) {
      setError('Isi minimal satu nilai medis sebelum menyimpan.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const response = await documentsApi.confirmExtraction(
        documentId,
        numericValues,
        checkupDate || undefined
      );
      setResult(response as ConfirmResult);
      sessionStorage.removeItem(`confirm-draft-${documentId}`);
      window.scrollTo({ top: 0 });
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Gagal menyimpan, coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const confidence = doc?.extraction?.confidence ?? {};
  const isManual = Boolean(doc?.isManual);
  const hasExtractedValues = Object.values(values).some((v) => String(v).trim() !== '');
  const confidenceOf = (key: FieldKey): number | undefined => {
    const value = (confidence as Record<string, number>)[key];
    return typeof value === 'number' ? value : undefined;
  };
  const isLowConfidence = (key: FieldKey): boolean => {
    const score = confidenceOf(key);
    return values[key].trim() !== '' && score !== undefined && score < 0.7;
  };

  if (!doc) {
    // Gagal memuat (mis. id tidak valid/bukan milik pengguna): tampilkan pesan jelas,
    // jangan biarkan pengguna menunggu spinner tanpa akhir.
    if (error) {
      return (
        <>
          <PageBreadcrumb
            backTo="/upload"
            crumbs={[
              { label: 'Beranda', to: '/dashboard' },
              { label: 'Unggah', to: '/upload' },
              { label: 'Konfirmasi Hasil' },
            ]}
          />
          <PageHeading
            title="Dokumen tidak dapat dimuat"
            subtitle="Dokumen ini tidak ada, bukan milik akun Anda, atau tautannya tidak valid."
          />
          <div className="card space-y-4">
            <p className="text-[14px] text-danger-600">{error}</p>
            <Button variant="secondary" onClick={() => navigate('/upload')}>
              Kembali ke unggah
            </Button>
          </div>
        </>
      );
    }
    return (
      <>
        <PageHeading
          title="Konfirmasi hasil ekstraksi"
          subtitle="Bandingkan nilai dengan dokumen asli. Perbaiki jika ada yang tidak sesuai sebelum analisis."
        />
        <div className="grid place-items-center py-20">
          <Icon name="loader-circle" size={32} className="animate-spin text-primary-600" />
        </div>
      </>
    );
  }

  // ---------- Hasil analisis ----------
  if (result) {
    const badge = PHASE_BADGE[result.phase.code] ?? PHASE_BADGE.UNDETERMINED;
    const hba1c = values.hba1c ? Number(values.hba1c.replace(',', '.')) : null;
    const fasting = values.fastingGlucose ? Number(values.fastingGlucose.replace(',', '.')) : null;

    return (
      <>
        <PageBreadcrumb
          backTo="/dashboard"
          crumbs={[
            { label: 'Beranda', to: '/dashboard' },
            { label: 'Unggah', to: '/upload' },
            { label: 'Konfirmasi Hasil', to: `/confirm/${documentId}` },
            { label: 'Hasil Analisis' },
          ]}
          onNavigate={requestNavigate}
        />
        <PageHeading
          title="Hasil analisis Anda"
          subtitle={`${formatDate(checkupDate)}. Nilai telah Anda tinjau dan simpan`}
        />

        {result.alert && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-control bg-danger-100 p-4 text-[14px] text-danger-600"
          >
            <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0" />
            <span>{result.alert.message}</span>
          </div>
        )}

        <section className="card space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-pill bg-success-100 text-success-600">
              <Icon name="check" size={20} />
            </span>
            <div>
              <h2 className="text-[17px] font-bold text-neutral-900">Analisis selesai</h2>
              <p className="text-[13px] text-neutral-500">
                Nilai yang Anda tinjau sudah disimpan.
              </p>
            </div>
          </div>

          <div className="space-y-2 border-t border-neutral-500/10 pt-4">
            <span
              className={`inline-flex items-center gap-2 rounded-pill px-3 py-2 text-[12px] font-semibold ${badge.className}`}
            >
              <Icon name={badge.icon} size={16} className="shrink-0" />
              {result.phase.label}
            </span>

            <p className="text-[20px] font-bold leading-7 text-neutral-900">
              {PHASE_HEADLINE[result.phase.code] ?? result.phase.label}
            </p>

            <p className="text-[14px] leading-6 text-neutral-500">
              Gunakan hasil ini untuk memantau rutinitas dan sebagai bahan diskusi dengan dokter.
            </p>
          </div>

          {result.phase.reason.length > 0 && (
            <div className="space-y-2 border-t border-neutral-500/10 pt-4">
              <p className="text-[14px] font-semibold text-neutral-900">Alasan</p>
              <ul className="list-disc space-y-1 pl-5 text-base text-neutral-900">
                {result.phase.reason.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="grid gap-6 sm:grid-cols-2">
          <MetricCard
            label="HbA1c"
            value={formatNumber(hba1c)}
            unit="%"
            caption={`${formatDate(checkupDate)}. Data terkonfirmasi`}
          />
          <MetricCard
            label="Gula darah puasa"
            value={formatNumber(fasting)}
            unit="mg/dL"
            caption="Nilai yang Anda konfirmasi"
          />
        </div>

        {result.recommendation && (
          <section className="card space-y-4">
            <h2 className="text-lg font-semibold text-neutral-900">Rekomendasi awal</h2>
            <dl className="space-y-3 text-base">
              <div className="space-y-1">
                <dt className="font-semibold text-neutral-900">Diet</dt>
                <dd className="text-neutral-500">{result.recommendation.diet}</dd>
              </div>
              <div className="space-y-1">
                <dt className="font-semibold text-neutral-900">Aktivitas</dt>
                <dd className="text-neutral-500">{result.recommendation.activity}</dd>
              </div>
              {result.recommendation.medicationNote && (
                <div className="space-y-1">
                  <dt className="font-semibold text-neutral-900">Catatan obat</dt>
                  <dd className="text-neutral-500">{result.recommendation.medicationNote}</dd>
                </div>
              )}
            </dl>
          </section>
        )}

        <Button icon="arrow-right" onClick={() => navigate('/recommendations')}>
          Lihat rekomendasi
        </Button>
        <Button
          variant="secondary"
          onClick={() => navigate('/upload')}
          className="!border-neutral-500/25 !bg-white hover:!border-primary-600 hover:!bg-white hover:!ring-2 hover:!ring-primary-600/30"
        >
          Unggah dokumen lain
        </Button>
      </>
    );
  }

  // ---------- Ekstraksi belum tersedia ----------
  if (!doc.extraction) {
    const isProcessing = doc.status === 'PROCESSING';
    return (
      <>
        <PageBreadcrumb
          backTo="/upload"
          crumbs={[
            { label: 'Beranda', to: '/dashboard' },
            { label: 'Unggah', to: '/upload' },
            { label: 'Konfirmasi Hasil' },
          ]}
          onBack={handleBack}
          onNavigate={requestNavigate}
        />
        <PageHeading
          title="Konfirmasi hasil ekstraksi"
          subtitle="Bandingkan nilai dengan dokumen asli."
        />
        <section className="card space-y-4">
          {isProcessing ? (
            <div className="flex items-center gap-3">
              <Icon name="loader-circle" size={22} className="animate-spin text-primary-600" />
              <p className="text-[14px] font-semibold text-neutral-900">
                Dokumen sedang dibaca. Mohon tunggu…
              </p>
            </div>
          ) : (
            <>
              <p className="text-[14px] leading-6 text-neutral-500">
                {doc.status === 'FAILED'
                  ? doc.errorMessage || 'Ekstraksi gagal. Coba lagi atau unggah ulang.'
                  : 'Tidak ada nilai medis yang berhasil dibaca dari dokumen. Pastikan dokumen jelas dan coba lagi.'}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button icon="refresh-cw" onClick={handleRetryExtraction} loading={isLoading} fullWidth={false}>
                  Coba lagi
                </Button>
                <Button variant="secondary" onClick={() => navigate('/upload')} fullWidth={false}>
                  Unggah ulang
                </Button>
              </div>
            </>
          )}
        </section>
      </>
    );
  }

  // ---------- Konfirmasi & koreksi ----------
  return (
    <>
      <PageBreadcrumb
        backTo="/upload"
        crumbs={[
          { label: 'Beranda', to: '/dashboard' },
          { label: 'Unggah', to: '/upload' },
          { label: 'Konfirmasi Hasil' },
        ]}
        onBack={handleBack}
        onNavigate={requestNavigate}
      />
      <PageHeading
        title={isManual ? 'Input nilai hasil pemeriksaan' : 'Konfirmasi hasil ekstraksi'}
        subtitle={
          isManual
            ? 'Isi nilai hasil pemeriksaan secara manual. Periksa kembali sebelum analisis.'
            : 'Bandingkan nilai dengan dokumen asli. Perbaiki jika ada yang tidak sesuai sebelum analisis.'
        }
      />

      {isManual ? (
        <InfoAlert title="Input manual">
          Tidak ada dokumen yang diunggah. Isi nilai pemeriksaan yang Anda ketahui; kolom kosong
          boleh dibiarkan. Bila tidak cukup data, fase menjadi Belum Dapat Ditentukan.
        </InfoAlert>
      ) : (
        <InfoAlert title="Belum ada klasifikasi final">
          Ini hasil bacaan dokumen, bukan hasil analisis. Nilai kosong boleh dibiarkan; bila tidak
          cukup data, fase menjadi Belum Dapat Ditentukan.
        </InfoAlert>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-control bg-danger-100 p-4 text-[14px] text-danger-600"
        >
          <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className={isManual ? 'grid gap-6' : 'grid gap-6 lg:grid-cols-2'}>
        {/* Kolom kiri: dokumen sumber (hanya untuk dokumen yang diunggah) */}
        {!isManual && (
          <section className="card space-y-4 self-start">
            <h2 className="text-lg font-semibold text-neutral-900">Dokumen sumber</h2>

            <div className="flex items-center justify-between">
              <p className="text-[13px] text-neutral-500">Pratinjau dokumen</p>
              <button
                type="button"
                onClick={openPreview}
                disabled={!filePreview}
                title="Perbesar pratinjau"
                aria-label="Perbesar pratinjau"
                className="text-neutral-500 transition-colors hover:text-primary-600 disabled:opacity-40"
              >
                <Icon name="zoom-in" size={20} />
              </button>
            </div>

            {filePreview ? (
              filePreview.isImage ? (
                <div className="flex min-h-[420px] items-center justify-center overflow-hidden rounded-md border border-neutral-500/40 bg-surface-50 p-2">
                  <img
                    src={filePreview.url}
                    alt={`Dokumen sumber: ${doc.originalName}`}
                    className="max-h-[70vh] w-full object-contain"
                  />
                </div>
              ) : (
                <div className="overflow-hidden rounded-md border border-neutral-500/40">
                  <iframe
                    src={filePreview.url}
                    title={doc.originalName}
                    className="h-[70vh] w-full"
                  />
                </div>
              )
            ) : (
              <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-md border border-neutral-500/40 p-6 text-center">
                <Icon name="file-text" size={32} className="text-neutral-500" />
                <p className="text-[13px] text-neutral-500">Memuat berkas dokumen…</p>
              </div>
            )}

            <Button variant="secondary" icon="maximize-2" onClick={openPreview} disabled={!filePreview}>
              Perbesar pratinjau
            </Button>
          </section>
        )}

        {/* Kolom kanan: nilai yang dapat diedit */}
        <div className="space-y-6">
          <section className="card space-y-4">
            <h2 className="text-lg font-semibold text-neutral-900">Nilai hasil pemeriksaan</h2>

            {!hasExtractedValues && !isManual && (
              <div role="status" className="flex items-start gap-2.5 rounded-control bg-warning-100 p-4 text-[14px] text-neutral-900">
                <Icon name="triangle-alert" size={18} className="mt-0.5 shrink-0" />
                <div className="space-y-2">
                  <span>OCR tidak menemukan nilai medis. Periksa dokumen sumber atau coba lagi.</span>
                  <div>
                    <Button variant="secondary" onClick={handleRetryExtraction} loading={isLoading} fullWidth={false}>
                      Coba lagi
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="checkupDate"
                className="block text-base font-semibold text-neutral-900"
              >
                Tanggal pemeriksaan
              </label>
              <div className="flex min-h-[48px] items-center gap-2 rounded-control border border-neutral-500/50 bg-white px-4 focus-within:border-primary-600 focus-within:ring-2 focus-within:ring-primary-600/40">
                <input
                  id="checkupDate"
                  type="date"
                  value={checkupDate}
                  onChange={(event) => setCheckupDate(event.target.value)}
                  className="h-full w-full bg-transparent py-3 text-base text-neutral-900 outline-none"
                />
                <Icon name="chevron-down" size={20} className="shrink-0 text-neutral-500" />
              </div>
            </div>

            {FIELD_ROWS.map((row, rowIndex) => (
              <div
                key={rowIndex}
                className={row.length === 2 ? 'grid gap-6 sm:grid-cols-2' : 'grid grid-cols-1'}
              >
                {row.map((field) =>
                  isLowConfidence(field.key) ? (
                    <div
                      key={field.key}
                      className="space-y-3 rounded-control bg-warning-100 p-4"
                    >
                      <div className="flex items-center gap-2">
                        <Icon
                          name="triangle-alert"
                          size={20}
                          className="shrink-0 text-neutral-900"
                        />
                        <p className="text-base font-semibold text-neutral-900">Mohon periksa</p>
                      </div>
                      <ValueInput
                        meta={field}
                        value={values[field.key]}
                        onChange={(value) => updateValue(field.key, value)}
                        isManual={isManual}
                      />
                      <p className="text-[13px] leading-5 text-neutral-900">
                        Keyakinan OCR rendah. Cocokkan dengan baris yang ditandai pada dokumen
                        sumber.
                      </p>
                    </div>
                  ) : (
                    <ValueInput
                      key={field.key}
                      meta={field}
                      value={values[field.key]}
                      onChange={(value) => updateValue(field.key, value)}
                      isManual={isManual}
                    />
                  )
                )}
              </div>
            ))}
          </section>

          <InfoAlert title="Pastikan angka dan satuan sesuai">
            Dengan menyimpan, Anda menyatakan telah meninjau nilai. Hasil fase berikutnya tidak
            menggantikan evaluasi dokter.
          </InfoAlert>

          <Button icon="check" onClick={handleConfirm} loading={isLoading}>
            Simpan &amp; Analisis
          </Button>
          <Button
            variant="secondary"
            onClick={() => navigate('/upload')}
            className="!border-neutral-500/25 !bg-white hover:!border-primary-600 hover:!bg-white hover:!ring-2 hover:!ring-primary-600/30"
          >
            Kembali ke dokumen
          </Button>
        </div>
      </div>

      {previewOpen && filePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="relative flex h-[85vh] w-full max-w-5xl flex-col rounded-card bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="truncate text-[14px] font-semibold text-neutral-900">{doc.originalName}</p>
              <div className="flex items-center gap-2">
                <button type="button" onClick={zoomOut} className="grid h-9 w-9 place-items-center rounded-control border border-neutral-500/25 text-neutral-700 hover:border-primary-600 hover:text-primary-600" aria-label="Perkecil">
                  -
                </button>
                <button type="button" onClick={zoomIn} className="grid h-9 w-9 place-items-center rounded-control border border-neutral-500/25 text-neutral-700 hover:border-primary-600 hover:text-primary-600" aria-label="Perbesar">
                  +
                </button>
                <button type="button" onClick={resetZoom} className="rounded-control border border-neutral-500/25 px-3 py-1.5 text-[13px] font-semibold text-neutral-700 hover:border-primary-600 hover:text-primary-600">
                  Reset
                </button>
                <button type="button" onClick={closePreview} className="grid h-9 w-9 place-items-center rounded-control border border-neutral-500/25 text-neutral-700 hover:border-danger-600/40 hover:text-danger-600" aria-label="Tutup">
                  <Icon name="x" size={16} />
                </button>
              </div>
            </div>
            <div
              className="relative flex-1 overflow-hidden rounded-control bg-surface-50"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              onWheel={(event) => {
                event.preventDefault();
                if (event.deltaY < 0) zoomIn();
                else zoomOut();
              }}
              style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
            >
              {filePreview.isImage ? (
                <img
                  src={filePreview.url}
                  alt={doc.originalName}
                  draggable={false}
                  className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
                  style={{
                    transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                />
              ) : (
                <iframe src={filePreview.url} title={doc.originalName} className="h-full w-full" />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLeave}
        title="Perubahan belum disimpan"
        message="Nilai yang Anda ubah belum disimpan. Yakin ingin meninggalkan halaman ini?"
        confirmLabel="Tinggalkan"
        danger
        onConfirm={() => {
          setConfirmLeave(false);
          if (pendingTarget) navigate(pendingTarget);
          setPendingTarget(null);
        }}
        onCancel={() => {
          setConfirmLeave(false);
          setPendingTarget(null);
        }}
      />
    </>
  );
}

function ValueInput({
  meta,
  value,
  onChange,
  isManual = false,
  hint,
}: {
  meta: FieldMeta;
  value: string;
  onChange: (value: string) => void;
  isManual?: boolean;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={`value-${meta.key}`}
        className="block text-base font-semibold text-neutral-900"
      >
        {meta.label}
      </label>
      <input
        id={`value-${meta.key}`}
        type="number"
        inputMode="decimal"
        step={meta.integer ? 1 : 'any'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={isManual ? 'Kosongkan bila tidak diukur' : 'Belum terbaca — opsional'}
        className="min-h-[48px] w-full rounded-control border border-neutral-500/50 bg-white px-4 py-3 text-base text-neutral-900 outline-none placeholder:text-neutral-500/60 focus:border-primary-600 focus:ring-2 focus:ring-primary-600/40"
      />
      {hint && <p className="text-[13px] leading-5 text-neutral-500">{hint}</p>}
      {meta.help && !isManual && (
        <p className="text-[13px] leading-5 text-neutral-500">{meta.help}</p>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  unit,
  caption,
}: {
  label: string;
  value: string;
  unit: string;
  caption: string;
}) {
  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-2">
        <Icon name="activity" size={20} className="shrink-0 text-neutral-500" />
        <p className="text-base text-neutral-500">{label}</p>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[36px] font-bold leading-[43px] text-neutral-900">{value}</span>
        <span className="text-base text-neutral-500">{unit}</span>
      </div>
      <p className="text-[13px] text-primary-600">{caption}</p>
    </section>
  );
}
