import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { authApi } from '../api/auth';
import { dashboardApi, DashboardData, LatestRecommendation } from '../api/dashboard';
import { documentsApi, Document } from '../api/documents';
import { appConfig } from '../config';
import PageHeading from '../components/PageHeading';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { Icon, type IconName } from '../components/icons';

type PhaseCode = 'CONTROLLED' | 'NEEDS_ATTENTION' | 'HIGH_RISK' | 'UNDETERMINED';

const PHASE_STYLES: Record<PhaseCode, { gradient: string; icon: IconName; message: string }> = {
  CONTROLLED: {
    gradient: 'from-success-600 to-emerald-500',
    icon: 'circle-check',
    message: 'Pertahankan pola makan dan aktivitas Anda.',
  },
  NEEDS_ATTENTION: {
    gradient: 'from-warning-500 to-amber-500',
    icon: 'clock-3',
    message: 'Tetap konsisten, kondisi Anda sedang dipantau.',
  },
  HIGH_RISK: {
    gradient: 'from-danger-600 to-rose-500',
    icon: 'triangle-alert',
    message: 'Segera konsultasikan dengan tenaga medis.',
  },
  UNDETERMINED: {
    gradient: 'from-neutral-500 to-slate-500',
    icon: 'info',
    message: 'Lengkapi data untuk melihat fase kondisi Anda.',
  },
};

function phaseStyle(code?: string) {
  return PHASE_STYLES[(code as PhaseCode) ?? 'UNDETERMINED'] ?? PHASE_STYLES.UNDETERMINED;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

function formatLongDate(value?: string | null): string {
  if (!value) return 'Tanggal belum tersedia';
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatTime(value?: string | null): string {
  if (!value) return '';
  return new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

const MEDICATION_STATUS: Record<string, { label: string; className: string; icon: IconName }> = {
  CONFIRMED: { label: 'Terkonfirmasi', className: 'badge-success', icon: 'circle-check' },
  MISSED: { label: 'Terlewat', className: 'badge-warning', icon: 'clock-3' },
  PENDING: { label: 'Menunggu', className: 'badge-neutral', icon: 'clock-3' },
};

export default function DashboardPage() {
  const user = authApi.getCurrentUser();

  const [data, setData] = useState<DashboardData | null>(null);
  const [lastDocument, setLastDocument] = useState<Document | null>(null);
  const [recommendation, setRecommendation] = useState<LatestRecommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError('');

      const [dashResult, docsResult, recResult] = await Promise.allSettled([
        dashboardApi.get(),
        documentsApi.list(1, 1),
        dashboardApi.getLatestRecommendation(),
      ]);

      if (!active) return;

      if (dashResult.status === 'fulfilled') {
        setData(dashResult.value);
      } else {
        setError('Gagal memuat dashboard. Coba lagi sebentar lagi.');
      }

      setLastDocument(docsResult.status === 'fulfilled' ? docsResult.value[0] ?? null : null);
      setRecommendation(recResult.status === 'fulfilled' ? recResult.value : null);
      setLoading(false);
    };

    load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const firstName = user?.name?.trim().split(/\s+/)[0] ?? 'Sahabat';
  const today = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        <PageHeading title={`${greeting()}, ${firstName}`} />
        <InfoAlert title="Dashboard tidak dapat dimuat" icon="triangle-alert">
          {error || 'Data belum tersedia.'}
        </InfoAlert>
        <Button fullWidth={false} onClick={() => setReloadKey((k) => k + 1)}>
          Coba lagi
        </Button>
      </div>
    );
  }

  if (!data.hasData || !data.latest) {
    return <DashboardEmpty firstName={firstName} />;
  }

  const style = phaseStyle(data.latest.phase.code);
  const values = data.latest.values;
  const glucoseSeries = data.charts.glucose;
  const chartData = glucoseSeries.map((point) => ({
    date: new Date(point.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    value: point.value,
    rawDate: point.date,
  }));
  const chartSafeMax = appConfig.glucoseChartSafeMax;
  const chartWarningMax = appConfig.glucoseChartWarningMax;
  const maxGlucose = Math.max(
    appConfig.glucoseChartAxisFloor,
    ...glucoseSeries.map((p) => p.value)
  );
  const glucoseDelta =
    glucoseSeries.length >= 2
      ? glucoseSeries[glucoseSeries.length - 1].value - glucoseSeries[glucoseSeries.length - 2].value
      : null;

  return (
    <div className="space-y-6">
      <PageHeading
        title={`${greeting()}, ${firstName}`}
        subtitle="Mari jaga rutinitas kesehatan, satu langkah setiap hari."
        actions={
          <p className="hidden text-[13px] text-neutral-500 sm:block">{today}</p>
        }
      />

      {data.activeAlert && (
        <div className="flex items-start gap-3 rounded-card border border-danger-600/20 bg-danger-100 p-4">
          <Icon name="triangle-alert" size={20} className="mt-0.5 shrink-0 text-danger-600" />
          <div>
            <p className="text-[15px] font-semibold text-danger-600">Perlu perhatian medis</p>
            <p className="text-[13px] leading-6 text-danger-600/80">{data.activeAlert.message}</p>
          </div>
        </div>
      )}

      {/* Fase saat ini */}
      <section
        className={`relative overflow-hidden rounded-card bg-gradient-to-br ${style.gradient} p-6 text-white shadow-card lg:p-7`}
      >
        <Icon
          name="heart-pulse"
          size={200}
          strokeWidth={1.2}
          className="pointer-events-none absolute -right-8 -top-10 text-white/10"
        />

        <div className="relative space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-white/20 px-3 py-1.5 text-[12px] font-semibold">
              <Icon name={style.icon} size={14} />
              {data.latest.phase.label}
            </span>
          </div>

          <div className="max-w-xl space-y-1.5">
            <p className="text-[22px] font-bold leading-8">{style.message}</p>
            <p className="text-[13px] text-white/80">
              {formatLongDate(data.latest.checkupDate)}. Berdasarkan nilai yang sudah Anda
              konfirmasi
            </p>
          </div>

          <Link
            to="/recommendations"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-control bg-white px-4 text-[14px] font-semibold text-primary-600 transition-opacity hover:opacity-90"
          >
            Lihat rekomendasi
            <Icon name="arrow-right" size={16} />
          </Link>
        </div>
      </section>

      {/* Metrik */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon="droplet"
          label="HbA1c"
          value={values?.hba1c != null ? String(values.hba1c) : '—'}
          unit="%"
          caption="Nilai terkonfirmasi terbaru"
        />
        <MetricCard
          icon="activity"
          label="Gula darah puasa"
          value={values?.fastingGlucose != null ? String(values.fastingGlucose) : '—'}
          unit="mg/dL"
          caption={deltaCaption(glucoseDelta, 'mg/dL')}
          captionTone={glucoseDelta !== null && glucoseDelta < 0 ? 'good' : 'muted'}
        />
        <MetricCard
          icon="heart-pulse"
          label="Tekanan darah"
          value={
            values?.systolic != null && values?.diastolic != null
              ? `${values.systolic}/${values.diastolic}`
              : '—'
          }
          unit="mmHg"
          caption={formatLongDate(data.latest.checkupDate)}
        />
        <MetricCard
          icon="scale"
          label="Berat badan"
          value={values?.weightKg != null ? String(values.weightKg) : '—'}
          unit="kg"
          caption="Input opsional dari profil"
        />
      </div>

      {/* Grafik */}
      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-neutral-500">
              {data.charts.glucose.length} kontrol terkonfirmasi
            </p>
            <h2 className="mt-1 text-[17px] font-bold text-neutral-900">
              Perjalanan gula darah Anda
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-success-100" /> ≤ {chartSafeMax}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-warning-100" />{' '}
              {`${chartSafeMax + 1}–${chartWarningMax}`}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-danger-100" /> &gt; {chartWarningMax}
            </span>
            <span className="text-neutral-500/70">mg/dL</span>
          </div>
        </div>

        {chartData.length === 0 ? (
          <p className="mt-6 text-[14px] text-neutral-500">
            Grafik muncul setelah ada minimal satu hasil terkonfirmasi.
          </p>
        ) : (
          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <ReferenceArea y1={0} y2={chartSafeMax} fill="#DCFCE7" fillOpacity={0.5} />
                <ReferenceArea y1={chartSafeMax} y2={chartWarningMax} fill="#FEF3C7" fillOpacity={0.6} />
                <ReferenceArea y1={chartWarningMax} y2={maxGlucose} fill="#FEE2E2" fillOpacity={0.6} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={[0, maxGlucose]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ stroke: '#4338CA', strokeOpacity: 0.2 }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid rgba(100,116,139,0.2)',
                    fontSize: 12,
                    boxShadow: '0 8px 24px rgba(30,27,75,0.12)',
                  }}
                  labelStyle={{ color: '#64748B' }}
                  formatter={(value: number) => [`${value} mg/dL`, 'Gula darah puasa']}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#4338CA"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#4338CA', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <Link
          to="/history"
          className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-primary-600 hover:underline"
        >
          Lihat riwayat lengkap
          <Icon name="chevron-right" size={16} />
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Obat hari ini */}
        <section className="card">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[17px] font-bold text-neutral-900">Obat hari ini</h2>
            <span className="text-[12px] text-neutral-500">
              {data.todayMedications.length} jadwal
            </span>
          </div>

          {data.todayMedications.length === 0 ? (
            <p className="mt-4 text-[14px] text-neutral-500">
              Belum ada jadwal obat untuk hari ini.
            </p>
          ) : (
            <ul className="mt-4 space-y-1">
              {data.todayMedications.map((med) => {
                const status = MEDICATION_STATUS[med.status] ?? MEDICATION_STATUS.PENDING;
                return (
                  <li
                    key={med.logId}
                    className="flex items-center gap-3 border-b border-neutral-500/10 py-3 last:border-none last:pb-0"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-surface-50 text-primary-600">
                      <Icon name="pill" size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-neutral-900">
                        {med.medicationName}
                      </p>
                      <p className="text-[12px] text-neutral-500">
                        {med.time ?? formatTime(med.scheduledFor)}, {med.dose}
                      </p>
                    </div>
                    <span className={`${status.className} shrink-0`}>
                      <Icon name={status.icon} size={12} />
                      {status.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-4 text-[12px] leading-5 text-neutral-500">
            Pengingat hanya di dalam aplikasi. Ikuti jadwal dari resep dokter.
          </p>
        </section>

        {/* Rekomendasi */}
        <section className="card">
          <h2 className="text-[17px] font-bold text-neutral-900">Langkah baik hari ini</h2>

          {recommendation ? (
            <ul className="mt-4 space-y-3">
              {recommendation.diet && (
                <RecommendationRow icon="utensils" text={recommendation.diet} />
              )}
              {recommendation.activity && (
                <RecommendationRow icon="activity" text={recommendation.activity} />
              )}
              {recommendation.medicationNote && (
                <RecommendationRow icon="pill" text={recommendation.medicationNote} />
              )}
            </ul>
          ) : (
            <p className="mt-4 text-[14px] leading-6 text-neutral-500">
              Rekomendasi muncul setelah Anda menyimpan hasil analisis.
            </p>
          )}

          <Link
            to="/recommendations"
            className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-primary-600 hover:underline"
          >
            Buka rekomendasi
            <Icon name="chevron-right" size={16} />
          </Link>
        </section>
      </div>

      {/* Dokumen terakhir */}
      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[17px] font-bold text-neutral-900">Dokumen terakhir</h2>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 rounded-control border border-neutral-500/25 bg-white px-3 py-2 text-[13px] font-semibold text-primary-600 transition-colors hover:border-primary-600 hover:bg-white hover:ring-2 hover:ring-primary-600/30"
          >
            <Icon name="upload" size={16} />
            Unggah pemeriksaan baru
          </Link>
        </div>

        {lastDocument ? (
          <Link
            to="/history"
            className="mt-4 flex items-center gap-3 rounded-control border border-neutral-500/10 p-3 transition-colors hover:bg-surface-50"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-surface-50 text-primary-600">
              <Icon name="file-text" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-neutral-900">
                {lastDocument.originalName}
              </p>
              <p className="text-[12px] text-neutral-500">
                {formatLongDate(lastDocument.checkupDate ?? lastDocument.uploadedAt)}.{' '}
                {documentStatusLabel(lastDocument.status)}
              </p>
            </div>
            <Icon name="chevron-right" size={18} className="shrink-0 text-neutral-500" />
          </Link>
        ) : (
          <p className="mt-4 text-[14px] text-neutral-500">Belum ada dokumen yang diunggah.</p>
        )}
      </section>
    </div>
  );
}

function deltaCaption(delta: number | null, unit: string): string {
  if (delta === null) return 'Nilai terkonfirmasi terbaru';
  if (delta === 0) return 'Stabil dari pemeriksaan sebelumnya';
  const arrow = delta < 0 ? '↓' : '↑';
  return `${arrow} ${Math.abs(delta)} ${unit} dari pemeriksaan sebelumnya`;
}

function documentStatusLabel(status: Document['status']): string {
  switch (status) {
    case 'CONFIRMED':
      return 'Terkonfirmasi';
    case 'EXTRACTED':
      return 'Siap ditinjau';
    case 'PROCESSING':
      return 'Sedang dibaca';
    case 'UNRECOGNIZED':
      return 'Tidak terbaca';
    default:
      return 'Gagal dibaca';
  }
}

function MetricCard({
  icon,
  label,
  value,
  unit,
  caption,
  captionTone = 'muted',
}: {
  icon: IconName;
  label: string;
  value: string;
  unit: string;
  caption: string;
  captionTone?: 'muted' | 'good';
}) {
  return (
    <div className="rounded-card border border-neutral-500/10 bg-white p-5 shadow-card">
      <div className="flex items-center gap-1.5 text-neutral-500">
        <Icon name={icon} size={16} />
        <span className="text-[12px] font-medium">{label}</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-[30px] font-bold leading-none tracking-tight text-neutral-900">
          {value}
        </span>
        {value !== '—' && <span className="text-[12px] text-neutral-500">{unit}</span>}
      </p>
      <p
        className={`mt-2 text-[12px] ${
          captionTone === 'good' ? 'font-medium text-success-600' : 'text-neutral-500'
        }`}
      >
        {caption}
      </p>
    </div>
  );
}

function RecommendationRow({ icon, text }: { icon: IconName; text: string }) {
  return (
    <li className="flex items-start gap-3 rounded-control border border-neutral-500/10 bg-surface-50/60 p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-white text-primary-600">
        <Icon name={icon} size={17} />
      </span>
      <p className="pt-1 text-[14px] leading-6 text-neutral-900">{text}</p>
    </li>
  );
}

function DashboardEmpty({ firstName }: { firstName: string }) {
  const steps = [
    'Unggah hasil pemeriksaan',
    'Periksa angka yang terbaca',
    'Pantau kondisi Anda',
  ];

  return (
    <div className="space-y-6">
      <PageHeading
        title={`${greeting()}, ${firstName}`}
        subtitle="Mari mulai perjalanan pemantauan kesehatan Anda."
      />

      <section className="card">
        <div className="flex flex-col items-center gap-5 px-2 py-6 text-center">
          <span className="grid h-20 w-20 place-items-center rounded-[20px] bg-primary-600/10 text-primary-600">
            <Icon name="file-text" size={36} />
          </span>
          <div className="max-w-md space-y-2">
            <h2 className="text-[20px] font-bold leading-7 text-neutral-900">
              Belum ada data pemeriksaan
            </h2>
            <p className="text-[14px] leading-6 text-neutral-500">
              Unggah foto atau PDF hasil pemeriksaan. Anda akan memeriksa angka sebelum analisis.
            </p>
          </div>
          <Link
            to="/upload"
            className="inline-flex min-h-[48px] w-full max-w-[280px] items-center justify-center gap-2 rounded-control bg-primary-600 px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#3B31B5]"
          >
            <Icon name="upload" size={18} />
            Unggah dokumen
          </Link>
        </div>
      </section>

      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step} className="rounded-card border border-neutral-500/10 bg-white p-4">
            <p className="text-[12px] font-bold text-primary-600">Langkah {index + 1}</p>
            <p className="mt-1 text-[14px] font-medium text-neutral-900">{step}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
