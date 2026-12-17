import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardApi, LatestRecommendation } from '../api/dashboard';
import PageHeading from '../components/PageHeading';
import PageBreadcrumb from '../components/PageBreadcrumb';
import InfoAlert from '../components/InfoAlert';
import { Icon, type IconName } from '../components/icons';
import { formatDate } from '../lib/format';

const PHASE_LABEL: Record<string, string> = {
  CONTROLLED: 'Terkontrol Baik',
  NEEDS_ATTENTION: 'Perlu Perhatian',
  HIGH_RISK: 'Berisiko Tinggi',
  UNDETERMINED: 'Belum Dapat Ditentukan',
};

interface Section {
  title: string;
  icon: IconName;
  body: string;
}

export default function RecommendationsPage() {
  const [data, setData] = useState<LatestRecommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    dashboardApi
      .getLatestRecommendation()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setError('Rekomendasi belum dapat dimuat.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const sections: Section[] = data
    ? [
        { title: 'Diet', icon: 'utensils', body: data.diet },
        { title: 'Aktivitas', icon: 'activity', body: data.activity },
        ...(data.medicationNote
          ? [{ title: 'Catatan obat', icon: 'pill' as IconName, body: data.medicationNote }]
          : []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageBreadcrumb backTo="/dashboard" crumbs={[{ label: 'Beranda', to: '/dashboard' }, { label: 'Rekomendasi' }]} />
      <PageHeading
        title="Rekomendasi gaya hidup"
        subtitle="Panduan umum untuk rutinitas Anda. Sesuaikan dengan kondisi dan arahan dokter."
        actions={
          data?.createdAt ? (
            <span className="text-[13px] text-neutral-500">
              Pemeriksaan {formatDate(data.createdAt)}
            </span>
          ) : undefined
        }
      />

      {loading ? (
        <div className="grid place-items-center py-20">
          <Icon name="loader-circle" size={28} className="animate-spin text-primary-600" />
        </div>
      ) : error ? (
        <InfoAlert title="Belum ada rekomendasi" icon="info">
          {error} Unggah dan simpan hasil pemeriksaan untuk mendapatkan panduan awal.
        </InfoAlert>
      ) : !data ? (
        <section className="card">
          <div className="flex flex-col items-center gap-4 px-2 py-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-[18px] bg-primary-600/10 text-primary-600">
              <Icon name="sparkles" size={28} />
            </span>
            <div className="max-w-sm space-y-1.5">
              <h2 className="text-[19px] font-bold text-neutral-900">Belum ada rekomendasi</h2>
              <p className="text-[14px] leading-6 text-neutral-500">
                Unggah hasil pemeriksaan dan simpan nilai yang sudah Anda tinjau untuk mendapatkan
                panduan awal.
              </p>
            </div>
            <Link
              to="/upload"
              className="inline-flex min-h-[44px] items-center justify-center rounded-control bg-primary-600 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#3B31B5]"
            >
              Unggah dokumen
            </Link>
          </div>
        </section>
      ) : (
        <>
          {data.phase && (
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-neutral-500/10 bg-white p-5 shadow-card">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-control bg-surface-50 text-primary-600">
                  <Icon name="heart-pulse" size={20} />
                </span>
                <div>
                  <p className="text-[12px] text-neutral-500">Fase pemeriksaan terbaru</p>
                  <p className="text-[15px] font-semibold text-neutral-900">
                    {PHASE_LABEL[data.phase] ?? data.phase}
                  </p>
                </div>
              </div>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary-600 hover:underline"
              >
                Lihat beranda
                <Icon name="chevron-right" size={16} />
              </Link>
            </section>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {sections.map((section) => (
              <section key={section.title} className="card space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-control bg-primary-600/10 text-primary-600">
                    <Icon name={section.icon} size={18} />
                  </span>
                  <h2 className="text-[16px] font-bold text-neutral-900">{section.title}</h2>
                </div>
                <p className="text-[14px] leading-6 text-neutral-500">{section.body}</p>
              </section>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              to="/history"
              className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-neutral-500/25 bg-white px-5 text-[14px] font-semibold text-primary-600 transition-colors hover:border-primary-600 hover:bg-white hover:ring-2 hover:ring-primary-600/30"
            >
              Lihat riwayat
            </Link>
            <Link
              to="/upload"
              className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-neutral-500/25 bg-white px-5 text-[14px] font-semibold text-primary-600 transition-colors hover:border-primary-600 hover:bg-white hover:ring-2 hover:ring-primary-600/30"
            >
              Unggah pemeriksaan baru
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
