import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import BrandMark from '../components/assets/BrandMark';
import { Icon } from '../components/icons';
import { appConfig } from '../config';

// Default masih placeholder: atur VITE_SUPPORT_EMAIL & VITE_PRIVACY_EFFECTIVE_DATE sebelum dipakai resmi.
const SUPPORT_EMAIL_PLACEHOLDER = appConfig.supportEmail;
const EFFECTIVE_DATE = appConfig.privacyEffectiveDate;

function Section({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="card space-y-3">
      <div className="flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-pill bg-primary-600/10 text-[13px] font-bold text-primary-600">
          {number}
        </span>
        <h2 className="text-[17px] font-bold leading-7 text-neutral-900">{title}</h2>
      </div>
      <div className="space-y-2.5 text-[14px] leading-6 text-neutral-500">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-surface-50">
      <header className="border-b border-neutral-500/10 bg-white">
        <div className="mx-auto flex h-[68px] w-full max-w-3xl items-center justify-between gap-4 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark size={28} />
            <span className="text-lg font-extrabold tracking-tight text-primary-600">glukain</span>
          </Link>
          <Link to="/" className="text-[14px] font-semibold text-primary-600 hover:underline">
            ← Kembali ke beranda
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-5 px-6 py-10">
        <div className="space-y-2">
          <h1 className="text-[28px] font-bold leading-tight text-neutral-900 sm:text-[32px]">
            Kebijakan Privasi &amp; Syarat Ketentuan
          </h1>
          <p className="text-[14px] leading-6 text-neutral-500">
            Berlaku sejak {EFFECTIVE_DATE}. Halaman ini menjelaskan data yang dikumpulkan Glukain,
            cara penggunaannya, batasan layanan, dan tanggung jawab pengguna.
          </p>
        </div>

        {/* Wajib tampil: dokumen ini template yang perlu ditinjau pemilik aplikasi. */}
        <div className="flex gap-3 rounded-control border border-warning-500/40 bg-warning-100 p-4">
          <Icon name="triangle-alert" size={20} className="mt-0.5 shrink-0 text-neutral-900" />
          <p className="text-[14px] leading-6 text-neutral-900">
            <strong className="font-semibold">Catatan template:</strong> dokumen ini adalah contoh
            yang disusun mengikuti perilaku aplikasi Glukain saat ini. Sebelum dipakai resmi,
            pemilik aplikasi perlu meninjaunya (termasuk kelengkapan dan dasar hukumnya) serta
            mengganti bagian placeholder seperti kontak dukungan dan tanggal berlaku.
          </p>
        </div>

        <Section number={1} title="Data yang kami kumpulkan">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="font-medium text-neutral-900">Akun:</strong> nama, alamat email,
              kata sandi yang disimpan sebagai hash Argon2id (bukan teks asli), zona waktu, dan
              waktu persetujuan saat mendaftar.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Dokumen hasil laboratorium:</strong>{' '}
              berkas JPG/PNG/PDF yang Anda unggah, nama dan ukuran berkas, tanggal pemeriksaan,
              status pembacaan, serta nilai yang dibaca AI dan Anda konfirmasi (mis. HbA1c, glukosa
              darah, kolesterol, tekanan darah, berat badan) beserta tingkat keyakinan bacaannya.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Hasil analisis:</strong> fase
              pemantauan hasil perhitungan aturan dan rekomendasi (diet, aktivitas, catatan obat)
              yang ditampilkan.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Catatan obat:</strong> nama, dosis,
              jadwal, dan riwayat konfirmasi minum obat.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Cek makanan:</strong> foto makanan,
              perkiraan gula dan karbohidrat, serta hasil aman/berisiko.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Chatbot:</strong> riwayat percakapan
              dengan asisten AI.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Notifikasi:</strong> pemberitahuan
              dalam aplikasi (peringatan, pengingat obat, status dokumen, langganan).
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Langganan:</strong> status dan
              riwayat transaksi Premium (nomor order, jumlah, waktu pembayaran). Data kartu atau
              metode pembayaran diproses oleh Midtrans dan tidak disimpan oleh Glukain.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Log aktivitas teknis:</strong> aksi
              (mis. login, verifikasi email, tindakan admin), alamat IP, user agent, dan waktu.
            </li>
          </ul>
        </Section>

        <Section number={2} title="Tujuan penggunaan & dasar persetujuan">
          <p>
            Data dipakai hanya untuk menjalankan layanan Glukain: verifikasi akun dan login yang
            aman, membaca dokumen pemeriksaan, menghitung fase dan rekomendasi, mengingatkan jadwal
            obat, menganalisis foto makanan, menjawab pertanyaan di chatbot, mengirim notifikasi,
            serta mengelola langganan Premium.
          </p>
          <p>
            Dasar pemrosesan data kesehatan adalah persetujuan Anda saat mendaftar (kotak centang
            &ldquo;Saya menyetujui Kebijakan Privasi dan pemrosesan data medis untuk layanan
            Glukain&rdquo;); waktu persetujuan disimpan bersama akun. Anda dapat menarik
            persetujuan kapan pun dengan menghapus akun. Glukain tidak menjual data Anda dan tidak
            memakainya untuk iklan.
          </p>
        </Section>

        <Section number={3} title="Pihak ketiga yang memproses data">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="font-medium text-neutral-900">Penyedia AI</strong> (Groq, Gemini,
              atau OpenRouter — sesuai konfigurasi server): menerima gambar/halaman dokumen
              pemeriksaan, foto makanan, dan pesan chatbot untuk dibaca atau dianalisis.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Midtrans</strong>: memproses
              pembayaran langganan Premium.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Brevo</strong>: mengirim email
              verifikasi dan atur ulang kata sandi.
            </li>
            <li>
              <strong className="font-medium text-neutral-900">Railway</strong>: tempat aplikasi,
              database, dan berkas unggahan dijalankan dan disimpan.
            </li>
          </ul>
          <p>
            Data dikirim ke masing-masing pihak hanya sebatas yang diperlukan untuk fungsi tersebut
            di atas.
          </p>
        </Section>

        <Section number={4} title="Penyimpanan & keamanan">
          <ul className="list-disc space-y-2 pl-5">
            <li>Kata sandi di-hash dengan Argon2id dan tidak pernah disimpan sebagai teks biasa.</li>
            <li>
              Sesi login memakai JWT akses berumur pendek dan refresh token yang disimpan sebagai
              hash di cookie httpOnly serta dirotasi saat diperbarui; reset kata sandi mengakhiri
              semua sesi lama.
            </li>
            <li>
              Setelah {appConfig.loginMaxAttempts} kali salah kata sandi, login dikunci sementara
              selama {appConfig.loginLockoutMinutes} menit.
            </li>
            <li>
              Data Anda (dokumen, nilai, obat, makanan, chat, notifikasi, langganan) hanya dapat
              diakses oleh akun Anda; admin pun tidak dapat melihat data medis pasien.
            </li>
            <li>
              Permintaan ke endpoint autentikasi dibatasi lajunya; unggahan dibatasi{' '}
              {appConfig.dailyUploadQuota} dokumen per hari per akun dengan format JPG/PNG/PDF
              maksimal {appConfig.maxUploadSizeMb} MB; email harus terverifikasi sebelum bisa login.
            </li>
            <li>Tindakan admin terhadap akun dicatat di log audit dengan alasan wajib.</li>
            <li>
              Berkas unggahan disimpan di penyimpanan server (volume Railway) dan datanya di
              database MySQL. Meski demikian, tidak ada sistem yang sepenuhnya bebas risiko — jaga
              kerahasiaan kata sandi dan perangkat Anda.
            </li>
          </ul>
        </Section>

        <Section number={5} title="Hak Anda & penghapusan data">
          <ul className="list-disc space-y-2 pl-5">
            <li>Melihat dan memperbarui nama, zona waktu, serta kata sandi di halaman Profil.</li>
            <li>Mengoreksi nilai hasil ekstraksi sebelum menekan Konfirmasi.</li>
            <li>
              Menghapus akun sendiri dari halaman Profil, yang menghapus akun beserta dokumen,
              hasil ekstraksi, data obat, makanan, chat, notifikasi, dan langganan Anda dari
              database.
            </li>
          </ul>
          <p>
            Catatan transparansi: log audit (termasuk tindakan admin dan riwayat penghapusan akun)
            tetap disimpan untuk keperluan keamanan dan tidak ikut dihapus. Berkas asli yang pernah
            diunggah saat ini belum ikut terhapus otomatis dari penyimpanan server — Anda dapat
            meminta penghapusannya melalui kontak dukungan di bagian 8.
          </p>
        </Section>

        <Section number={6} title="Batasan medis & etika">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Glukain <strong className="font-medium text-neutral-900">bukan alat diagnosis</strong>{' '}
              dan tidak menggantikan pemeriksaan atau nasihat dokter.
            </li>
            <li>
              Glukain <strong className="font-medium text-neutral-900">tidak meresepkan obat</strong>.
              Catatan obat berasal dari input Anda sendiri.
            </li>
            <li>
              Fase pemantauan dan rekomendasi adalah{' '}
              <strong className="font-medium text-neutral-900">
                perkiraan berbasis aturan ambang batas
              </strong>{' '}
              dari nilai yang Anda konfirmasi — bukan diagnosis medis dan tidak menjamin hasil
              tertentu.
            </li>
            <li>
              Pembacaan AI/OCR atas dokumen dan foto, serta jawaban chatbot,{' '}
              <strong className="font-medium text-neutral-900">dapat keliru</strong>. Selalu
              periksa ulang angkanya dan jangan jadikan chatbot sebagai pengganti nasihat tenaga
              medis.
            </li>
            <li>
              Keputusan medis tetap tanggung jawab Anda bersama dokter/tenaga medis yang menangani;
              tetap ikuti arahan mereka.
            </li>
            <li>
              Untuk kondisi darurat,{' '}
              <strong className="font-medium text-neutral-900">
                segera hubungi dokter atau layanan gawat darurat terdekat
              </strong>{' '}
              — jangan mengandalkan aplikasi.
            </li>
          </ul>
        </Section>

        <Section number={7} title="Tanggung jawab pengguna & ketentuan Premium">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Data yang Anda unggah adalah milik Anda sendiri (atau Anda berhak memakainya); jangan
              mengunggah data orang lain tanpa izin.
            </li>
            <li>
              Jangan menyalahgunakan layanan: mencoba mengakses akun/data orang lain, mengunggah
              berkas berbahaya, atau mengganggu jalannya server.
            </li>
            <li>
              Premium: akses fitur Premium berlaku {appConfig.premiumDurationDays} hari per
              pembayaran Rp {appConfig.premiumPrice.toLocaleString('id-ID')} (sesuai harga yang
              tampil saat checkout) dan diproses melalui Midtrans. Masa aktif mengikuti
              konfirmasi pembayaran; setelah berakhir, fitur Premium nonaktif sampai Anda
              memperpanjang.
            </li>
          </ul>
        </Section>

        <Section number={8} title="Perubahan kebijakan & kontak">
          <p>
            Tanggal berlaku dokumen ini: {EFFECTIVE_DATE}. Kebijakan dapat diperbarui seiring
            perubahan fitur atau aturan; versi terbaru selalu tersedia di halaman ini. Untuk
            perubahan penting, pemberitahuan akan diupayakan melalui email terdaftar atau
            notifikasi di aplikasi.
          </p>
          <p>
            Pertanyaan, permintaan salinan atau penghapusan data, dan kendala layanan dapat
            dikirim ke kontak dukungan:{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL_PLACEHOLDER}`}
              className="font-medium text-primary-600 hover:underline"
            >
              {SUPPORT_EMAIL_PLACEHOLDER}
            </a>{' '}
            <span className="text-neutral-500">
              (placeholder — ganti dengan alamat dukungan resmi sebelum dokumen dipakai).
            </span>
          </p>
        </Section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[14px]">
          <Link to="/" className="font-semibold text-primary-600 hover:underline">
            ← Kembali ke beranda
          </Link>
          <Link to="/register" className="font-semibold text-primary-600 hover:underline">
            Buat akun →
          </Link>
        </div>
      </main>
    </div>
  );
}
