import PageHeading from '../components/PageHeading';

export default function PrivacyPage() {
  return (
    <div className="space-y-6">
      <PageHeading title="Kebijakan privasi & syarat ketentuan" subtitle="Informasi tentang penggunaan data dan layanan." />
      <section className="card space-y-3">
        <h2 className="text-[17px] font-bold text-neutral-900">Privasi</h2>
        <p className="text-[14px] leading-6 text-neutral-500">
          Data medis dan dokumen hanya tersimpan di akun Anda. Kami tidak membagikan data pribadi ke pihak ketiga tanpa izin.
        </p>
      </section>
      <section className="card space-y-3">
        <h2 className="text-[17px] font-bold text-neutral-900">Syarat ketentuan</h2>
        <p className="text-[14px] leading-6 text-neutral-500">
          Hasil analisis bersifat perkiraan dan bukan pengganti saran dokter. Pengguna bertanggung jawab atas keputusan medis yang diambil.
        </p>
      </section>
    </div>
  );
}
