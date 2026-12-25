import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';
import { appConfig } from '../config';
import AuthLayout, { AuthFooter } from '../components/auth/AuthLayout';
import FormHeading from '../components/auth/FormHeading';
import Notice from '../components/auth/Notice';
import TextField from '../components/auth/TextField';
import Button from '../components/Button';
import { Icon } from '../components/icons';

const PASSWORD_MIN_LENGTH = appConfig.passwordMinLength;
const PASSWORD_RECOMMENDED_LENGTH = appConfig.passwordRecommendedLength;

function strengthHint(password: string): string {
  if (password.length === 0) {
    return `Minimal ${PASSWORD_MIN_LENGTH} karakter, ada huruf dan angka.`;
  }
  if (password.length >= PASSWORD_RECOMMENDED_LENGTH) {
    return `Kuat. Disarankan minimal ${PASSWORD_RECOMMENDED_LENGTH} karakter.`;
  }
  if (password.length >= PASSWORD_MIN_LENGTH) {
    return `Sedang. Disarankan minimal ${PASSWORD_RECOMMENDED_LENGTH} karakter.`;
  }
  return `Lemah. Minimal ${PASSWORD_MIN_LENGTH} karakter.`;
}

export default function RegisterPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const update = (key: keyof typeof form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setServerError('');
  };

  const toggleConsent = () => {
    setConsent((value) => !value);
    setErrors((current) => {
      if (!current.consent) return current;
      const next = { ...current };
      delete next.consent;
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};

    if (!form.name.trim()) next.name = 'Kolom ini wajib diisi.';
    if (!form.email.trim()) next.email = 'Kolom ini wajib diisi.';
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Format email tidak valid.';

    const unmet: string[] = [];
    if (!form.password) next.password = 'Kolom ini wajib diisi.';
    else {
      if (form.password.length < PASSWORD_MIN_LENGTH) unmet.push(`minimal ${PASSWORD_MIN_LENGTH} karakter`);
      if (!/[a-zA-Z]/.test(form.password)) unmet.push('mengandung huruf');
      if (!/[0-9]/.test(form.password)) unmet.push('mengandung angka');
      if (unmet.length > 0) {
        next.password = `Syarat yang belum terpenuhi: ${unmet.join(', ')}.`;
      }
    }

    if (!form.confirmPassword) next.confirmPassword = 'Kolom ini wajib diisi.';
    else if (form.password !== form.confirmPassword) {
      next.confirmPassword = 'Konfirmasi password tidak sama.';
    }
    if (!consent) next.consent = 'Kolom ini wajib diisi.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setServerError('');
    if (!validate()) return;

    setIsLoading(true);
    try {
      await authApi.register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        consent: true,
      });
      navigate(`/verify-email?email=${encodeURIComponent(form.email.trim())}`, {
        state: { email: form.email.trim() },
      });
    } catch (err: any) {
      if (!err.response) {
        setServerError('Tidak ada koneksi internet atau server bermasalah. Coba lagi.');
      } else if (err.code === 'ECONNABORTED') {
        setServerError('Permintaan melebihi batas waktu. Coba lagi.');
      } else {
        setServerError(err.response?.data?.error?.message || 'Pendaftaran gagal, coba lagi.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <FormHeading
        title="Mulai bersama Glukain"
        subtitle="Buat akun untuk memantau kondisi Anda. Khusus pasien yang telah didiagnosis diabetes."
      />

      <form onSubmit={handleSubmit} className="space-y-6" noValidate autoComplete="off">
        {serverError && <Notice tone="danger">{serverError}</Notice>}

        <TextField
          label="Nama lengkap"
          value={form.name}
          onChange={(event) => update('name', event.target.value)}
          error={errors.name}
          autoComplete="off"
          placeholder="Siti Rahmawati"
        />

        <TextField
          label="Email"
          type="email"
          value={form.email}
          onChange={(event) => update('email', event.target.value)}
          error={errors.email}
          autoComplete="off"
          placeholder="siti.rahmawati@email.com"
        />

        <TextField
          label="Password"
          toggleable
          value={form.password}
          onChange={(event) => update('password', event.target.value)}
          error={errors.password}
          hint={strengthHint(form.password)}
          autoComplete="off"
        />

        <TextField
          label="Konfirmasi password"
          toggleable
          value={form.confirmPassword}
          onChange={(event) => update('confirmPassword', event.target.value)}
          error={errors.confirmPassword}
          autoComplete="off"
        />

        <div className="space-y-2">
          <div className="flex items-start gap-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={consent}
              aria-label="Setujui kebijakan privasi"
              onClick={toggleConsent}
              className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-sm border transition-colors ${
                consent
                  ? 'border-primary-600 bg-primary-600 text-white'
                  : 'border-neutral-500/60 bg-white text-transparent'
              }`}
            >
              <Icon name="check" size={16} />
            </button>
            <p
              onClick={toggleConsent}
              className="cursor-pointer text-left text-base leading-6 text-neutral-900"
            >
              Saya menyetujui{' '}
              <Link
                to="/privacy"
                onClick={(event) => event.stopPropagation()}
                className="font-semibold text-primary-600 hover:underline"
              >
                Kebijakan Privasi
              </Link>{' '}
              dan pemrosesan data medis untuk layanan Glukain. (Wajib)
            </p>
          </div>
          {errors.consent && <p className="text-[13px] text-danger-600">{errors.consent}</p>}
        </div>

        <Button type="submit" icon="arrow-right" loading={isLoading}>
          Daftar
        </Button>

        <p className="text-center text-base text-neutral-900">
          Sudah punya akun?{' '}
          <Link to="/login" className="font-semibold text-primary-600 hover:underline">
            Masuk
          </Link>
        </p>

        <p className="text-[13px] leading-5 text-neutral-500">
          Setelah daftar, cek email Anda untuk verifikasi. Data kesehatan hanya dapat diakses oleh
          Anda.
        </p>
      </form>

      <AuthFooter />
    </AuthLayout>
  );
}
