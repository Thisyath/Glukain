import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardApi } from '../api/dashboard';
import PageHeading from '../components/PageHeading';
import InfoAlert from '../components/InfoAlert';
import Button from '../components/Button';
import { Icon, type IconName } from '../components/icons';
import { formatDate, formatNumber } from '../lib/format';

interface HistoryData {
  enough: boolean;
  hba1cTrend: Array<{ date: string; value: number }>;
  phaseTrend: Array<{ date: string; phase: string; label: string }>;
  checkups: Array<{ documentId?: string | null; date: string; phase: string; label: string }>;
}

const RANGES: Array<{ value: string; label: string }> = [
  { value: '3m', label: '3 bulan' },
  { value: '6m', label: '6 bulan' },
  { value: '1y', label: '1 tahun' },
  { value: 'all', label: 'Semua' },
];

const PHASE_BADGE: Record<string, { className: string; icon: IconName }> = {
  CONTROLLED: { className: 'badge-success', icon: 'circle-check' },
  NEEDS_ATTENTION: { className: 'badge-warning', icon: 'clock-3' },
  HIGH_RISK: { className: 'badge-danger', icon: 'triangle-alert' },
  UNDETERMINED: { className: 'badge-neutral', icon: 'info' },
};

export default function HistoryPage() {
  const [range, setRange] = useState('6m');
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });
  const filterRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [data, setData] = useState<HistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [reloadStatus, setReloadStatus] = useState('');

  useEffect(() => {
    const index = RANGES.findIndex((item) => item.value === range);
    const button = filterRefs.current[index];
    if (button) {
      setIndicator({ left: button.offsetLeft, width: button.offsetWidth });
    }
  }, [range]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const result = (await dashboardApi.getHistory(range)) as HistoryData;
        if (active) {
          setData(result);
          if (reloadKey > 0) setReloadStatus('Data berhasil diperbarui');
        }
      } catch {
        if (active) setError('Riwayat tidak dapat dimuat. Coba lagi sebentar lagi.');
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [range, reloadKey]);

  const chartData = (data?.hba1cTrend ?? []).map((point) => ({
    date: new Date(point.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    value: point.value,
  }));

  const first = data?.hba1cTrend?.[0]?.value;
  const last = data?.hba1cTrend?.[data.hba1cTrend.length - 1]?.value;
  const delta = first !== undefined && last !== undefined ? last - first : null;
  const maxHba1c = Math.max(10, ...chartData.map((point) => point.value));

  return (
    <div className="space-y-6">
      <PageHeading
        title="Riwayat pemeriksaan"
        subtitle="Lihat perubahan HbA1c dan fase kondisi dari waktu ke waktu."
        actions={
          <div className="relative flex flex-wrap gap-1 rounded-control border border-neutral-500/15 bg-white p-1">
            <span
              className="absolute top-1 bottom-1 rounded-[9px] bg-primary-600 transition-all duration-300 ease-out"
              style={{ left: indicator.left, width: indicator.width }}
            />
            {RANGES.map((option, index) => (
              <button
                key={option.value}
                ref={(element) => {
                  filterRefs.current[index] = element;
                }}
                type="button"
                onClick={() => setRange(option.value)}
                className={`relative z-10 min-h-[36px] rounded-[9px] px-3 text-[13px] font-semibold transition-colors ${
                  range === option.value ? 'text-white' : 'text-neutral-500 hover:text-neutral-900'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        }
      />

      {error && (
        <InfoAlert title="Riwayat tidak dapat dimuat" icon="triangle-alert">
          {error}
        </InfoAlert>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center py-20">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
        </div>
      ) : !data || data.checkups.length === 0 ? (
        <section className="card">
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-[18px] bg-primary-600/10 text-primary-600">
              <Icon name="chart" size={28} />
            </span>
            <div className="max-w-sm space-y-1.5">
              <h2 className="text-[18px] font-bold text-neutral-900">Belum ada riwayat</h2>
              <p className="text-[14px] leading-6 text-neutral-500">
                Riwayat muncul setelah Anda menyimpan hasil pemeriksaan pertama.
              </p>
            </div>
            <Link
              to="/upload"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-control bg-primary-600 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#3B31B5]"
            >
              <Icon name="upload" size={16} />
              Unggah pemeriksaan
            </Link>
          </div>
        </section>
      ) : (
        <div className={`relative min-h-[320px] space-y-6 transition-opacity duration-300 ${loading ? 'opacity-60' : 'opacity-100'}`}>
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-600/20 border-b-primary-600" />
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard
              icon="file-check-2"
              label="Pemeriksaan tersimpan"
              value={`${data.checkups.length}`}
              unit="kontrol"
            />
            <SummaryCard
              icon="droplet"
              label="HbA1c terakhir"
              value={last !== undefined ? formatNumber(last) : '—'}
              unit="%"
            />
            <SummaryCard
              icon={delta !== null && delta < 0 ? 'trending-down' : 'trending-up'}
              label="Perubahan HbA1c"
              value={delta === null ? '—' : `${delta > 0 ? '+' : ''}${formatNumber(delta)}`}
              unit="poin"
              tone={delta !== null && delta < 0 ? 'good' : 'muted'}
            />
          </div>

          <section className="card">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="text-[17px] font-bold text-neutral-900">Tren HbA1c</h2>
              <p className="text-[12px] text-neutral-500">Garis putus-putus = target umum 7%</p>
            </div>

            {chartData.length < 2 ? (
              <p className="mt-5 text-[14px] leading-6 text-neutral-500">
                Tren butuh minimal dua pemeriksaan. Unggah hasil kontrol berikutnya untuk melihat
                arah perkembangan.
              </p>
            ) : (
              <div className="mt-4 h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[0, maxHba1c]}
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
                      formatter={(value: number) => [`${formatNumber(value)} %`, 'HbA1c']}
                    />
                    <ReferenceLine y={7} stroke="#F59E0B" strokeDasharray="4 4" />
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
          </section>

          <section className="card">
            <h2 className="text-[17px] font-bold text-neutral-900">Daftar pemeriksaan</h2>
            <p className="mt-1 text-[13px] text-neutral-500">
              Urut dari yang terbaru. Fase ditentukan dari nilai yang Anda konfirmasi.
            </p>

            <ul className="mt-4 divide-y divide-neutral-500/10">
              {[...data.checkups].reverse().map((checkup, index) => {
                const badge = PHASE_BADGE[checkup.phase] ?? PHASE_BADGE.UNDETERMINED;
                return (
                  <li
                    key={`${checkup.documentId ?? 'checkup'}-${checkup.date}-${index}`}
                    className="flex flex-wrap items-center gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-surface-50 text-primary-600">
                      <Icon name="calendar-check" size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-neutral-900">
                        {formatDate(checkup.date)}
                      </p>
                      <p className="text-[12px] text-neutral-500">Pemeriksaan terkonfirmasi</p>
                    </div>
                    <span className={badge.className}>
                      <Icon name={badge.icon} size={12} />
                      {checkup.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          fullWidth={false}
          icon={loading ? 'loader-circle' : 'refresh-cw'}
          disabled={loading}
          onClick={() => {
            setReloadStatus('');
            setReloadKey((key) => key + 1);
          }}
        >
          {loading ? 'Memuat...' : 'Muat ulang'}
        </Button>
        {reloadStatus && (
          <span className="text-[13px] font-medium text-success-600">{reloadStatus}</span>
        )}
        {error && reloadKey > 0 && (
          <span className="text-[13px] font-medium text-danger-600">Gagal memperbarui data</span>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  unit,
  tone = 'muted',
}: {
  icon: IconName;
  label: string;
  value: string;
  unit: string;
  tone?: 'muted' | 'good';
}) {
  return (
    <div className="rounded-card border border-neutral-500/10 bg-white p-5 shadow-card">
      <div className="flex items-center gap-1.5 text-neutral-500">
        <Icon name={icon} size={16} />
        <span className="text-[12px] font-medium">{label}</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1.5">
        <span
          className={`text-[28px] font-bold leading-none tracking-tight ${
            tone === 'good' ? 'text-success-600' : 'text-neutral-900'
          }`}
        >
          {value}
        </span>
        {value !== '—' && <span className="text-[12px] text-neutral-500">{unit}</span>}
      </p>
    </div>
  );
}
