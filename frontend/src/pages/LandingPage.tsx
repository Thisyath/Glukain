import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/icons';
import BrandMark from '../components/assets/BrandMark';

const BENEFITS: Array<{ icon: IconName; title: string; description: string }> = [
  {
    icon: 'file-check-2',
    title: 'Hasil lab terbaca otomatis',
    description:
      'Unggah foto atau PDF hasil pemeriksaan. Anda meninjau dan mengoreksi angkanya sebelum analisis.',
  },
  {
    icon: 'heart-pulse',
    title: 'Ringkasan kondisi yang jelas',
    description:
      'Lihat tren gula darah dan panduan umum makan serta aktivitas yang lebih mudah diikuti.',
  },
  {
    icon: 'pill',
    title: 'Jadwal obat sesuai resep',
    description:
      'Catat jadwal dari resep dokter dan konfirmasi minum obat langsung dari aplikasi.',
  },
];

const STEPS: Array<{ title: string; description: string }> = [
  {
    title: 'Daftar dan verifikasi email',
    description: 'Akun privat untuk satu pasien. Setujui pemrosesan data medis saat mendaftar.',
  },
  {
    title: 'Unggah dokumen dokter',
    description: 'Foto hasil laboratorium atau resep. Format JPG, PNG, atau PDF.',
  },
  {
    title: 'Periksa angka, lalu pantau',
    description: 'Koreksi nilai yang salah baca, simpan, dan ikuti perkembangan dari beranda.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-neutral-500/10 bg-white/90 backdrop-blur">
        <nav className="mx-auto flex h-[68px] w-full max-w-[1536px] items-center justify-between gap-6 px-6 lg:px-12">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size={32} />
            <span className="text-xl font-extrabold tracking-tight text-primary-600">glukain</span>
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            <a href="#manfaat" className="text-[14px] font-medium text-neutral-500 hover:text-neutral-900">
              Manfaat
            </a>
            <a href="#cara-kerja" className="text-[14px] font-medium text-neutral-500 hover:text-neutral-900">
              Cara kerja
            </a>
            <a href="#keamanan" className="text-[14px] font-medium text-neutral-500 hover:text-neutral-900">
              Keamanan
            </a>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="hidden rounded-control border border-primary-600/20 bg-white px-4 py-2.5 text-[14px] font-semibold text-primary-600 transition-colors hover:bg-primary-600 hover:text-white sm:block"
            >
              Masuk
            </Link>
            <Link
              to="/register"
              className="rounded-control border border-primary-600/20 bg-white px-4 py-2.5 text-[14px] font-semibold text-primary-600 transition-colors hover:bg-primary-600 hover:text-white"
            >
              Daftar
            </Link>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#2E2A72] via-primary-600 to-[#5B21B6]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 h-[420px] w-[420px] rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 left-1/4 h-[360px] w-[360px] rounded-full bg-[#91BDF4]/20 blur-3xl"
        />

        <div className="relative mx-auto grid w-full max-w-[1536px] items-center gap-16 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-12 lg:py-24">
          <div className="space-y-6">

            <h1 className="text-[38px] font-extrabold leading-[1.15] tracking-tight text-white sm:text-[48px] lg:text-[56px]">
              Pantau diabetes lebih mudah, mandiri, dan aman
            </h1>

            <p className="max-w-2xl text-[17px] leading-7 text-white/85">
              Pahami hasil pemeriksaan, bangun kebiasaan baik, dan jaga rutinitas obat sesuai
              resep. Semua dalam satu website, tanpa instalasi.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-control bg-primary-600 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white hover:text-primary-600"
              >
                Mulai sekarang
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[48px] items-center justify-center rounded-control bg-primary-600 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-white hover:text-primary-600"
              >
                Masuk ke akun
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[13px] text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="shield-check" size={16} /> Data medis privat
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="file-check-2" size={16} /> Anda meninjau setiap angka
              </span>
            </div>
          </div>

          {/* Contoh tampilan beranda */}
          <div className="relative mx-auto w-full max-w-[460px]">
            <div className="rounded-card bg-white p-5 shadow-modal">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12px] font-medium text-neutral-500">Fase pemeriksaan</p>
                <span className="badge bg-warning-100 text-neutral-900">
                  <Icon name="clock-3" size={12} /> Perlu perhatian
                </span>
              </div>

              <p className="mt-3 text-[17px] font-bold leading-6 text-neutral-900">
                Tetap konsisten, kondisi Anda dipantau.
              </p>
              <p className="mt-1 text-[12px] text-neutral-500">
                Berdasarkan nilai yang sudah Anda konfirmasi
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-control bg-surface-50 p-3">
                  <p className="text-[11px] text-neutral-500">HbA1c</p>
                  <p className="mt-1 text-[20px] font-bold leading-none text-neutral-900">
                    7,4 <span className="text-[11px] font-medium text-neutral-500">%</span>
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-success-600">↓ 0,7 poin</p>
                </div>
                <div className="rounded-control bg-surface-50 p-3">
                  <p className="text-[11px] text-neutral-500">Gula darah puasa</p>
                  <p className="mt-1 text-[20px] font-bold leading-none text-neutral-900">
                    142 <span className="text-[11px] font-medium text-neutral-500">mg/dL</span>
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-success-600">↓ 16 mg/dL</p>
                </div>
              </div>

              <svg viewBox="0 0 260 64" className="mt-4 h-16 w-full" aria-hidden="true">
                <defs>
                  <linearGradient id="heroArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4338CA" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#4338CA" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 46 L43 38 L86 42 L130 27 L173 31 L216 16 L260 20"
                  fill="none"
                  stroke="#4338CA"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M0 46 L43 38 L86 42 L130 27 L173 31 L216 16 L260 20 L260 64 L0 64 Z"
                  fill="url(#heroArea)"
                />
              </svg>
            </div>

            <div className="absolute -bottom-4 -left-4 hidden items-center gap-2 rounded-control bg-white px-3 py-2 text-[12px] font-semibold text-neutral-900 shadow-card sm:flex">
              <Icon name="circle-check" size={16} className="text-success-600" />
              Dokumen terkonfirmasi
            </div>
          </div>
        </div>
      </section>

      {/* Manfaat */}
      <section id="manfaat" className="bg-surface-50">
        <div className="mx-auto w-full max-w-[1536px] px-6 py-16 lg:px-12 lg:py-20">
          <div className="max-w-2xl space-y-3">
            <h2 className="text-[28px] font-bold leading-tight text-neutral-900 sm:text-[32px]">
              Satu tempat untuk rutinitas sehat Anda
            </h2>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {BENEFITS.map((benefit) => (
              <article key={benefit.title} className="card space-y-3">
                <span className="grid h-11 w-11 place-items-center rounded-control bg-primary-600/10 text-primary-600">
                  <Icon name={benefit.icon} size={22} />
                </span>
                <h3 className="text-[16px] font-semibold text-neutral-900">{benefit.title}</h3>
                <p className="text-[14px] leading-6 text-neutral-500">{benefit.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Cara kerja */}
      <section id="cara-kerja" className="bg-white">
        <div className="mx-auto w-full max-w-[1536px] px-6 py-16 lg:px-12 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="space-y-3">
              <h2 className="text-[28px] font-bold leading-tight text-neutral-900 sm:text-[32px]">
                Mulai dari hasil pemeriksaan Anda
              </h2>
              <p className="max-w-md text-[14px] leading-6 text-neutral-500">
                Tiga langkah singkat sampai data kesehatan Anda tersimpan dan bisa dipantau.
              </p>
            </div>

            <ol className="space-y-1">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex gap-4 border-b border-neutral-500/10 py-5 last:border-b-0"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-pill bg-primary-600 text-[13px] font-bold text-white">
                    {index + 1}
                  </span>
                  <div className="space-y-1">
                    <p className="text-[15px] font-semibold text-neutral-900">{step.title}</p>
                    <p className="text-[14px] leading-6 text-neutral-500">{step.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Keamanan */}
      <section id="keamanan" className="bg-surface-50">
        <div className="mx-auto w-full max-w-[1536px] px-6 py-16 lg:px-12">
          <div className="rounded-card bg-white p-8 shadow-card lg:p-10">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-primary-600/10 text-primary-600">
                  <Icon name="shield-check" size={24} />
                </span>
                <div className="space-y-1.5">
                  <h2 className="text-[20px] font-bold text-neutral-900">
                    Data medis Anda tetap privat
                  </h2>
                  <p className="max-w-xl text-[14px] leading-6 text-neutral-500">
                    Dokumen hanya dapat dibuka oleh akun Anda. Anda bisa memperbaiki nilai dan
                    mengelola akun serta data kapan saja dari halaman pengaturan.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-white pb-16 pt-16 lg:pb-20">
        <div className="mx-auto w-full max-w-[1536px] px-6 lg:px-12">
          <div className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#2E2A72] via-primary-600 to-[#5B21B6] px-8 py-12 text-center lg:px-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/10 blur-2xl"
            />
            <div className="relative mx-auto max-w-xl space-y-4">
              <h2 className="text-[26px] font-bold leading-tight text-white sm:text-[32px]">
                Langkah pertama, mulai hari ini.
              </h2>
              <p className="text-[14px] leading-6 text-white/85">
                Untuk Anda yang sudah didiagnosis diabetes oleh dokter. Tetap ikuti arahan tenaga
                medis yang menangani Anda.
              </p>
              <div className="pt-2">
                <Link
                  to="/register"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-control bg-white px-6 text-[15px] font-semibold text-primary-600 transition-colors hover:bg-white/90"
                >
                  Daftar gratis
                  <Icon name="arrow-right" size={18} />
                </Link>
              </div>
            </div>
          </div>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-neutral-500/10 pt-6">
            <div className="flex items-center gap-2">
              <BrandMark size={26} />
              <span className="text-[14px] font-bold text-neutral-900">glukain</span>
            </div>
            <div className="flex items-center gap-5 text-[13px] text-neutral-500">
              <Link to="/privacy" className="font-medium hover:text-neutral-900 hover:underline">
                Kebijakan Privasi
              </Link>
              <span>© 2026 Glukain</span>
            </div>
          </footer>
        </div>
      </section>
    </div>
  );
}
